import { dbNow } from '../../db/types';
import { logError, logInfo } from '../../nest/audit/audit-log.logger';
import { inOrder } from '../../nest/common/in-order';
import { DatabaseLifecycle } from '../../nest/database/database-lifecycle.service';
import { withRequestContext } from '../../nest/database/request-context';
import { UnitOfWork } from '../../nest/database/unit-of-work';
import { ROUTD_MIGRATIONS } from './routd-migrations';
import { RoutdRepository } from './routd.repository';
import { EntityManager, MikroORM } from '@mikro-orm/core';
import { Injectable, OnModuleInit } from '@nestjs/common';

/**
 * Brings the ROUTD tables up to date. Runs at module init, which is after
 * `buildApp()` has opened the database and run the core migrations, and again
 * after a restore or demo reset swaps the database in.
 */
@Injectable()
export class RoutdSchemaService extends RoutdRepository implements OnModuleInit {
  constructor(
    em: EntityManager,
    private readonly orm: MikroORM,
    private readonly uow: UnitOfWork,
    private readonly lifecycle: DatabaseLifecycle,
  ) {
    super(em);
  }

  async onModuleInit(): Promise<void> {
    await this.migrate();
    this.lifecycle.onReopened(async () => {
      try {
        await this.migrate();
      } catch (error) {
        // A listener that throws would fail the reopen itself.
        logError(`[routd] migrations after reopening the database failed: ${String(error)}`);
      }
    });
  }

  async migrate(): Promise<void> {
    await withRequestContext(this.orm, async () => {
      await this.uow.transactional(async () => {
        const db = this.db();
        await db.schema
          .createTable('routd_migrations')
          .ifNotExists()
          .addColumn('name', 'text', (c) => c.primaryKey().notNull())
          .addColumn('applied_at', 'text', (c) => c.notNull())
          .execute();
        const applied = await db.selectFrom('routd_migrations').select('name').execute();
        const done = new Set(applied.map((row) => row.name));
        await inOrder(
          ROUTD_MIGRATIONS.filter((migration) => !done.has(migration.name)),
          async (migration) => {
            await migration.up(db);
            await db.insertInto('routd_migrations').values({ name: migration.name, applied_at: dbNow() }).execute();
            logInfo(`[routd] applied migration ${migration.name}`);
          },
        );
      });
    });
  }
}
