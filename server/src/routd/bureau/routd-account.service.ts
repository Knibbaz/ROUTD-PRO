import { readEnv } from '../../app-config';
import { Users } from '../../db/entities/Users.entity';
import type { UsersRepository } from '../../db/repositories/Users.repository';
import { BCRYPT_COST } from '../../nest/auth/auth.helpers';
import { UnitOfWork } from '../../nest/database/unit-of-work';
import { RoutdAgencyRepository } from '../db/routd-agency.repository';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';

/** The accounts an agency makes for its clients and advisers. */
@Injectable()
export class RoutdAccountService {
  constructor(
    @InjectRepository(Users) private readonly users: UsersRepository,
    private readonly agencies: RoutdAgencyRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /** The account with this address, made with the given name when there is none. */
  async findOrCreate(name: string, email: string): Promise<number> {
    const existing = await this.users.findByEmailCI(email);
    if (existing) return existing.id;
    // Nobody can sign in with this password: the invitation lets them set their own.
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('base64url'), BCRYPT_COST);
    return this.uow.transactional(async () => {
      const inserted = await this.users.insertUser({
        username: await this.freeUsername(usernameFrom(name)),
        email,
        password_hash: passwordHash,
        role: 'user',
        first_seen_version: readEnv().app.appVersion || '0.0.0',
        // Typed by the agency, vouched for by nobody.
        email_self_asserted: 1,
      });
      await this.agencies.setDisplayName(inserted.id, name);
      return inserted.id;
    });
  }

  private async freeUsername(base: string, attempt = 1): Promise<string> {
    const candidate = attempt === 1 ? base : `${base}${attempt}`;
    if ((await this.users.findIdByUsernameCIAny(candidate)) === null) return candidate;
    return this.freeUsername(base, attempt + 1);
  }
}

/** "Carla de Vries" → "carla.de.vries". */
function usernameFrom(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .slice(0, 30)
    .replace(/^\.|\.$/g, '');
  return slug.length > 1 ? slug : 'reiziger';
}
