import { utcSuffix } from '../../db/types';
import { notFound } from '../../nest/common/domain-error';
import { inOrder } from '../../nest/common/in-order';
import { preventSharePhotoCaching } from '../../nest/journey/journey-share-access';
import type { PhotoAssetKind } from '../../nest/memories/photo-provider';
import { PhotoResolverService } from '../../nest/memories/photo-resolver.service';
import { RoutdAccessRepository } from '../db/routd-access.repository';
import { RoutdShareRepository, type ShareWithAgency } from '../db/routd-share.repository';
import { RoutdSharedContentRepository } from '../db/routd-shared-content.repository';
import { ROUTD_TEXTS, routdLanguage } from '../i18n/routd-texts';
import { Injectable } from '@nestjs/common';
import type {
  RoutdMyAgency,
  RoutdShare,
  RoutdShareCreateRequest,
  RoutdSharedContentResponse,
  RoutdSharedJournal,
  RoutdShareKind,
} from '@trek/shared';

import type { Response } from 'express';

/** For advisers, whose side of ROUTD is Dutch. */
const SHARE_GONE = ROUTD_TEXTS.nl.shareNotFound;

/**
 * Sharing by a client with their agency (docs/routd-pro-ontwerp.md §3.2): one
 * trip, journal or story at a time, read-only, until revoked. The agency never
 * becomes a member of the item, so nothing reaches it except what these reads
 * return, and after a revoke they return nothing.
 */
@Injectable()
export class RoutdShareService {
  constructor(
    private readonly shares: RoutdShareRepository,
    private readonly content: RoutdSharedContentRepository,
    private readonly access: RoutdAccessRepository,
    private readonly photos: PhotoResolverService,
  ) {}

  /** The agencies the user is a client of, with their advisers, so sharing says with whom. */
  async myAgencies(userId: number): Promise<RoutdMyAgency[]> {
    const agencies = await this.shares.agenciesOfClient(userId);
    const advisers = await this.shares.advisersOf(agencies.map((agency) => agency.id));
    return agencies.map((agency) => ({
      id: agency.id,
      name: agency.name,
      logo: agency.logo,
      color: agency.color,
      contactName: agency.contact_name,
      contactEmail: agency.contact_email,
      contactPhone: agency.contact_phone,
      emergencyPhone: agency.emergency_phone,
      advisers: advisers
        .filter((adviser) => adviser.agency_id === agency.id)
        .map((adviser) => ({ userId: adviser.user_id, name: adviser.display_name || adviser.username })),
    }));
  }

  async myShares(userId: number): Promise<RoutdShare[]> {
    return await this.readableShares(await this.shares.live({ clientId: userId }));
  }

  async share(userId: number, request: RoutdShareCreateRequest): Promise<RoutdShare> {
    const texts = await this.textsFor(userId);
    const mine = await this.access.affiliations(userId);
    if (!mine.clientOf.includes(request.agencyId)) throw notFound(texts.agencyNotFound);
    const title = await this.titleOf(userId, request.kind, request.targetId);
    if (title === null) throw notFound(texts.notYours);
    await this.shares.insert(request.agencyId, userId, request.kind, request.targetId);
    const [row] = await this.shares.live({
      clientId: userId,
      agencyId: request.agencyId,
      kind: request.kind,
      targetId: request.targetId,
    });
    return toShare(row, title);
  }

  async revoke(userId: number, shareId: number): Promise<void> {
    const [row] = await this.shares.live({ id: shareId, clientId: userId });
    if (!row) throw notFound((await this.textsFor(userId)).shareNotFound);
    await this.shares.revoke(row.id);
  }

  /** What a traveller reads, in their own language. */
  private async textsFor(userId: number) {
    return ROUTD_TEXTS[routdLanguage(await this.access.savedLanguage(userId))];
  }

  /** What a client shares with the adviser's agency. */
  async sharedByClient(adviserId: number, clientId: number): Promise<RoutdShare[]> {
    const mine = await this.access.affiliations(adviserId);
    const theirs = await this.access.affiliations(clientId);
    const agencyIds = mine.advises.filter((id) => theirs.clientOf.includes(id));
    if (agencyIds.length === 0) throw notFound('Klant niet gevonden.');
    const result: RoutdShare[] = [];
    await inOrder(agencyIds, async (agencyId) => {
      const shares = await this.readableShares(await this.shares.live({ agencyId, clientId }));
      if (shares.length === 0) return;
      await this.access.logAccess({ agencyId, adviserId, clientId, subject: 'share_list', targetId: clientId });
      result.push(...shares);
    });
    return result;
  }

  async read(adviserId: number, shareId: number): Promise<RoutdSharedContentResponse> {
    const { row, title } = await this.readable(adviserId, shareId);
    const share = toShare(row, title);
    const content =
      row.kind === 'trip'
        ? { share, trip: await this.content.sharedTrip(row.target_id), journal: null }
        : { share, trip: null, journal: await this.journalOf(row, title) };
    await this.access.logAccess({
      agencyId: row.agency_id,
      adviserId,
      clientId: row.client_id,
      subject: 'share',
      targetId: row.id,
    });
    return content;
  }

  /** A photo of a shared story, location stripped like a public share's. */
  async streamPhoto(
    adviserId: number,
    shareId: number,
    photoId: number,
    kind: PhotoAssetKind,
    res: Response,
  ): Promise<void> {
    const { row, title } = await this.readable(adviserId, shareId);
    const entries = row.kind === 'trip' ? [] : (await this.journalOf(row, title)).entries;
    if (!entries.some((entry) => entry.photos.some((photo) => photo.id === photoId))) throw notFound(SHARE_GONE);
    const owner = (await this.content.photoOwner(photoId)) ?? row.client_id;
    // No cache may keep it: a revoke has to take effect at once.
    preventSharePhotoCaching(res);
    await this.photos.streamPublicPhoto(res, owner, photoId, kind);
  }

  /** A live share an adviser of its agency may read, or a 404. */
  private async readable(adviserId: number, shareId: number): Promise<{ row: ShareWithAgency; title: string }> {
    const [row] = await this.shares.live({ id: shareId });
    const mine = await this.access.affiliations(adviserId);
    if (!row || !mine.advises.includes(row.agency_id)) throw notFound(SHARE_GONE);
    const theirs = await this.access.affiliations(row.client_id);
    if (!theirs.clientOf.includes(row.agency_id)) throw notFound(SHARE_GONE);
    const title = await this.titleOf(row.client_id, row.kind, row.target_id);
    if (title === null) throw notFound(SHARE_GONE);
    return { row, title };
  }

  /** The shares whose item still exists and is still the client's. */
  private async readableShares(rows: ShareWithAgency[]): Promise<RoutdShare[]> {
    const titles = await Promise.all(rows.map((row) => this.titleOf(row.client_id, row.kind, row.target_id)));
    return rows.flatMap((row, i) => (titles[i] === null ? [] : [toShare(row, titles[i])]));
  }

  /** The item's title when `clientId` owns it and may share it, else null. */
  private async titleOf(clientId: number, kind: RoutdShareKind, targetId: number): Promise<string | null> {
    if (kind === 'trip') {
      const trip = await this.access.tripFacts(targetId);
      // Agency trips are the agency's already.
      return trip && trip.ownerId === clientId && !trip.agency ? await this.content.tripTitle(targetId) : null;
    }
    if (kind === 'journey') {
      return (await this.access.journeyOwner(targetId)) === clientId ? await this.content.journeyTitle(targetId) : null;
    }
    const entry = await this.content.entry(targetId);
    if (!entry || entry.journeyOwnerId !== clientId || entry.authorId !== clientId) return null;
    if (entry.isDraft || entry.type === 'skeleton') return null;
    return entry.title?.trim() || entry.date;
  }

  /** The stories of a shared journal, or the single shared story under its journal's title. */
  private async journalOf(row: ShareWithAgency, title: string): Promise<RoutdSharedJournal> {
    if (row.kind === 'journey') {
      return { title, entries: await this.content.sharedEntries({ journeyId: row.target_id }, row.client_id) };
    }
    const entry = await this.content.entry(row.target_id);
    return {
      title: entry?.journeyTitle ?? title,
      entries: await this.content.sharedEntries({ entryId: row.target_id }, row.client_id),
    };
  }
}

function toShare(row: ShareWithAgency, title: string): RoutdShare {
  return {
    id: row.id,
    agencyId: row.agency_id,
    agencyName: row.agency_name,
    kind: row.kind,
    targetId: row.target_id,
    title,
    sharedAt: utcSuffix(row.created_at) ?? row.created_at,
  };
}
