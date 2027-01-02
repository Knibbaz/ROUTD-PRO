import { getAppUrl } from '../../app-config';
import { PasswordResetTokens } from '../../db/entities/PasswordResetTokens.entity';
import { Users } from '../../db/entities/Users.entity';
import type { PasswordResetTokensRepository } from '../../db/repositories/PasswordResetTokens.repository';
import type { UsersRepository } from '../../db/repositories/Users.repository';
import { dbNow } from '../../db/types';
import { notFound } from '../../nest/common/domain-error';
import { UnitOfWork } from '../../nest/database/unit-of-work';
import { MailerService } from '../../nest/notifications/mailer/mailer.service';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';
import type { RoutdDelivery } from '@trek/shared';

import { createHash, randomBytes } from 'node:crypto';

/** An invitation stays usable for a week; a "forgot password" link lasts an hour. */
const INVITE_LINK_DAYS = 7;

export interface RoutdInvitation {
  subject: string;
  /** Plain text, without the link. */
  body: string;
  /** Why the mail came, under the button. */
  footer: string;
  /** Where the button goes for somebody who has signed in before. */
  path: string;
}

export interface RoutdSent {
  delivery: RoutdDelivery;
  /** The link that was mailed or logged; for the installation admin only. */
  link: string;
}

/**
 * Invitations to a client's or adviser's own address. Somebody who has never
 * signed in gets a link to choose a password, on the core's reset-password
 * page; an adviser who made the account never sees it, or they could sign in
 * as their client.
 */
@Injectable()
export class RoutdInviteService {
  constructor(
    @InjectRepository(Users) private readonly users: UsersRepository,
    @InjectRepository(PasswordResetTokens) private readonly tokens: PasswordResetTokensRepository,
    private readonly mailer: MailerService,
    private readonly uow: UnitOfWork,
  ) {}

  mailConfigured(): Promise<boolean> {
    return this.mailer.isSmtpConfigured();
  }

  /** Whether the account can already sign in: it has before, or it uses single sign-on. */
  async canSignIn(userId: number): Promise<boolean> {
    const user = await this.users.findById(userId);
    return !!user && (!!user.login_count || !!user.oidc_sub);
  }

  async invite(userId: number, invitation: RoutdInvitation): Promise<RoutdSent> {
    const user = await this.users.findById(userId);
    if (!user || user.is_guest) throw notFound('Gebruiker niet gevonden.');
    const appUrl = getAppUrl();
    const needsPassword = !(await this.canSignIn(userId));
    const link = needsPassword
      ? `${appUrl}/reset-password?token=${await this.issuePasswordLink(userId, user.email)}`
      : `${appUrl}${invitation.path}`;
    return { delivery: await this.send(user.email, link, needsPassword, invitation), link };
  }

  /**
   * A reset token with a week to live. The core hashes tokens with SHA-256;
   * the bureau e2e test sets a password through the core with one of these.
   */
  private async issuePasswordLink(userId: number, email: string): Promise<string> {
    const raw = randomBytes(32).toString('base64url');
    const expires = dbNow(new Date(Date.now() + INVITE_LINK_DAYS * 86_400_000));
    await this.uow.transactional(async () => {
      await this.tokens.consumeAllLiveForUser(userId);
      await this.tokens.insertToken({
        user_id: userId,
        token_hash: createHash('sha256').update(raw).digest('hex'),
        expires_at: expires,
        created_ip: null,
        email,
      });
    });
    return raw;
  }

  private async send(
    to: string,
    link: string,
    needsPassword: boolean,
    invitation: RoutdInvitation,
  ): Promise<RoutdDelivery> {
    if (!(await this.mailer.isSmtpConfigured())) {
      // As the core does for reset links: to stdout only, never to the log
      // file, so the admin can pass it on.
      process.stdout.write(`\n===== ROUTD INVITATION (SMTP is not configured) =====\nto: ${to}\nurl: ${link}\n\n`);
      return 'log';
    }
    const footerHref = `${getAppUrl()}/forgot-password`;
    const sent = await this.mailer.sendStandaloneEmail(to, {
      subject: invitation.subject,
      body: needsPassword
        ? `${invitation.body}\n\nKies eerst een wachtwoord. Deze link werkt ${INVITE_LINK_DAYS} dagen.`
        : invitation.body,
      lang: 'nl',
      cta: { label: needsPassword ? 'Wachtwoord instellen' : 'Bekijken', href: link },
      footer: { text: invitation.footer, linkLabel: 'Wachtwoord vergeten', href: footerHref },
    });
    return sent ? 'email' : 'failed';
  }
}
