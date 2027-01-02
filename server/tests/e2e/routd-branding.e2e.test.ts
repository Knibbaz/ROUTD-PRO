/**
 * Nothing that reaches an agency's client carries upstream's name: no mail says
 * TREK or "by Maurice", and upstream's release notes and donation requests are
 * not shown. Upstream merges bring new translations and notices; these tests
 * fail when one of them slips through.
 */
import { buildApp } from '../../src/bootstrap';
import { withRequestContext } from '../../src/nest/database/request-context';
import {
  buildEmailHtml,
  buildPasswordResetHtml,
  brandAll,
  getEventText,
} from '../../src/nest/notifications/mailer/email-html';
import { MailerService } from '../../src/nest/notifications/mailer/mailer.service';
import type { NotifEventType } from '../../src/nest/notifications/notification-events';
import { SystemNoticesService } from '../../src/nest/system-notices/system-notices.service';
import { isUpstreamPromotion } from '../../src/routd/branding/routd-notices.interceptor';
import { withSameOrigin } from '../helpers/auth';
import { setAppSetting, setUserSetting } from '../helpers/factories/settings';
import { makeUser, type UserRow } from '../helpers/factories/users';
import { sessionCookie } from './harness';
import { MikroORM } from '@mikro-orm/core';
import type { INestApplication } from '@nestjs/common';
import type { SystemNoticeDto } from '@trek/shared';
import { EVENT_TEXTS, PASSWORD_RESET_I18N } from '@trek/shared/i18n/externalNotifications';

import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue({ messageId: 'test' }) }));
vi.mock('nodemailer', () => ({ default: { createTransport: vi.fn(() => ({ sendMail })) } }));

const UPSTREAM = /\bTREK\b|Maurice/;

let app: INestApplication;
let server: Server;
let orm: MikroORM;
let carla: UserRow;

interface SentMail {
  subject: string;
  text?: string;
  html?: string;
}
const sentMails = (): SentMail[] => sendMail.mock.calls.map((call) => call[0] as SentMail);

function expectOwnName(mail: SentMail): void {
  expect(mail.subject).not.toMatch(UPSTREAM);
  expect(mail.text ?? '').not.toMatch(UPSTREAM);
  expect(mail.html ?? '').not.toMatch(UPSTREAM);
}

beforeAll(async () => {
  app = await buildApp();
  server = app.getHttpServer() as Server;
  orm = app.get(MikroORM);
  carla = (await makeUser(orm, { username: 'carla', email: 'carla@voorbeeld.test' })).user;
  await setUserSetting(orm, carla.id, 'language', 'nl');
  await setAppSetting(orm, 'smtp_host', 'mail.internal.example');
  await setAppSetting(orm, 'smtp_port', '587');
  await setAppSetting(orm, 'smtp_from', 'reizen@voorbeeld.test');
});

beforeEach(() => sendMail.mockClear());

afterAll(async () => {
  await app.close();
});

describe('ROUTD mail', () => {
  it('ROUTD-BRAND-001: "forgot password" mails under our own name', async () => {
    const req = request(server).post('/api/auth/forgot-password').send({ email: 'carla@voorbeeld.test' });
    withSameOrigin(req);
    const res = await req;
    expect(res.status).toBe(200);
    await vi.waitFor(() => expect(sendMail).toHaveBeenCalled());

    const [mail] = sentMails();
    expect(mail.subject).toBe('Reset je wachtwoord');
    expect(mail.html).toContain('ROUTD-account');
    expectOwnName(mail);
  });

  it('ROUTD-BRAND-002: notification, invitation and test mails too', async () => {
    const mailer = app.get(MailerService);
    await withRequestContext(orm, async () => {
      await mailer.sendEmail(carla.email, 'Je reis is bijgewerkt', 'Nieuwe tijden.', carla.id);
      await mailer.sendStandaloneEmail(carla.email, {
        subject: 'Reisbureau Zon nodigt je uit',
        body: 'Je reis staat klaar.',
        lang: 'nl',
        cta: { label: 'Bekijken', href: 'https://demo.routd.online' },
        footer: { text: 'Van Reisbureau Zon.', linkLabel: 'Wachtwoord vergeten', href: 'https://demo.routd.online' },
      });
      await mailer.testSmtp('admin@voorbeeld.test');
    });

    expect(sentMails().map((mail) => mail.subject)).toEqual([
      'Je reis is bijgewerkt',
      'Reisbureau Zon nodigt je uit',
      'ROUTD test notification',
    ]);
    sentMails().forEach(expectOwnName);
  });

  it('ROUTD-BRAND-003: every language and every event renders without upstream names', () => {
    const params = new Proxy({}, { get: () => 'x' }) as Record<string, string>;
    const events = Object.keys(EVENT_TEXTS.en) as NotifEventType[];
    for (const lang of Object.keys(PASSWORD_RESET_I18N)) {
      for (const event of events) {
        const { title, body } = getEventText(lang, event, params);
        expect(`${lang} ${event}: ${title} ${body}`).not.toMatch(UPSTREAM);
        expect(buildEmailHtml(title, body, lang, '/dashboard')).not.toMatch(UPSTREAM);
      }
      const strings = brandAll(PASSWORD_RESET_I18N[lang]);
      expect(buildPasswordResetHtml(strings.subject, strings, 'carla', 'https://x.test', lang)).not.toMatch(UPSTREAM);
    }
  });
});

describe('upstream announcements', () => {
  it('ROUTD-BRAND-004: release notes and donation requests are left out', async () => {
    const notices = app.get(SystemNoticesService);
    const upstream = await withRequestContext(orm, () => notices.getActiveFor(carla.id, new Set(['release']), '5.3.1'));
    // Upstream would show it to this brand-new account; otherwise this test proves nothing.
    expect(upstream.map((n) => n.id)).toContain('release-notes');

    const res = await request(server)
      .get('/api/system-notices/active?supports=release&ui=5.3.1')
      .set({ Cookie: sessionCookie(carla.id) });
    expect(res.status).toBe(200);
    expect((res.body as SystemNoticeDto[]).filter(isUpstreamPromotion)).toEqual([]);
    expect((res.body as SystemNoticeDto[]).map((n) => n.id)).not.toContain('release-notes');
  });

  it('ROUTD-BRAND-005: other notices stay', () => {
    const notice = (over: Partial<SystemNoticeDto>): SystemNoticeDto => ({
      id: 'x',
      display: 'banner',
      severity: 'warn',
      titleKey: 't',
      bodyKey: 'b',
      dismissible: true,
      ...over,
    });
    expect(isUpstreamPromotion(notice({}))).toBe(false);
    expect(isUpstreamPromotion(notice({ cta: { kind: 'link', labelKey: 'l', href: 'https://routd.online' } }))).toBe(
      false,
    );
    expect(isUpstreamPromotion(notice({ cta: { kind: 'link', labelKey: 'l', href: 'https://ko-fi.com/x' } }))).toBe(
      true,
    );
  });
});
