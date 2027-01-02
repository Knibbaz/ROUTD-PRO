import type { RoutdDB } from './routd-tables';
import type { EntityManager } from '@mikro-orm/core';
import type { SqlEntityManager } from '@mikro-orm/sql';

import type { Kysely } from 'kysely';
import { randomInt } from 'node:crypto';

/** Base of the ROUTD repositories: Kysely over the request's EntityManager. */
export abstract class RoutdRepository {
  protected constructor(private readonly entityManager: EntityManager) {}

  protected db(): Kysely<RoutdDB> {
    // The validating getContext(), so code that runs outside a request context
    // fails loudly, as it does in the core's TrekRepository.
    return (this.entityManager.getContext() as SqlEntityManager).getKysely<RoutdDB>();
  }
}

/** A new ROUTD row id: random, so ids cannot be walked, and an exact JS number. */
export const newRoutdId = (): number => randomInt(1, 2 ** 47);
