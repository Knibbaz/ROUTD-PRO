/**
 * Gives one existing account the demo trip.
 *
 *   npm run build   (repo root)
 *   cd server && node --require tsconfig-paths/register dist/routd/demo-trip/seed-demo-trip.js \
 *     --email demo@example.com --agency "Reisbureau De Wereld" --emergency "+31 20 123 45 67"
 *
 * It boots the app without listening and loads the seeder into it, so no core
 * file has to know about this command. App code is imported only once the
 * environment is loaded, because src/config reads it at import time.
 */
import 'reflect-metadata';

import { MikroORM } from '@mikro-orm/core';
import type { INestApplicationContext } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

import { parseArgs } from 'node:util';

const USAGE = 'Usage: seed-demo-trip --email <account> [--agency <name>] [--emergency <number>]';

/** Obviously not a real number, for a seed run without one. */
const DEFAULT_EMERGENCY = '+31 20 000 00 00';
const DEFAULT_AGENCY = 'ROUTD';

export interface SeedRuntime {
  app: Pick<INestApplicationContext, 'get'>;
  close: () => Promise<void>;
}

export interface SeedArgs {
  email: string;
  agencyName: string;
  emergencyNumber: string;
}

export function parseSeedArgs(argv: readonly string[]): SeedArgs | null {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: { email: { type: 'string' }, agency: { type: 'string' }, emergency: { type: 'string' } },
    });
    if (!values.email) return null;
    return {
      email: values.email,
      agencyName: values.agency || DEFAULT_AGENCY,
      emergencyNumber: values.emergency || DEFAULT_EMERGENCY,
    };
  } catch {
    // An unknown flag or a flag without its value.
    return null;
  }
}

async function bootServer(): Promise<SeedRuntime> {
  const { buildApp } = await import('../../bootstrap');
  const app = await buildApp();
  return { app, close: () => app.close() };
}

/** Runs the command and answers its exit code. */
export async function runSeedCommand(
  argv: readonly string[],
  boot: () => Promise<SeedRuntime> = bootServer,
): Promise<number> {
  const args = parseSeedArgs(argv);
  if (!args) {
    process.stderr.write(`${USAGE}\n`);
    return 1;
  }

  const { Users } = await import('../../db/entities/Users.entity');
  const { withRequestContext } = await import('../../nest/database/request-context');
  const { DemoTripModule } = await import('./demo-trip.module');
  const { DemoTripSeeder } = await import('./demo-trip.seeder');

  const runtime = await boot();
  try {
    const orm = runtime.app.get(MikroORM);
    const loaded = await runtime.app.get(LazyModuleLoader, { strict: false }).load(() => DemoTripModule);
    const seeder = loaded.get(DemoTripSeeder);
    const tripId = await withRequestContext(orm, async () => {
      const user = await orm.em.getRepository(Users).findByEmailCI(args.email);
      return user ? seeder.seed({ userId: user.id, ...args }) : null;
    });
    if (tripId === null) {
      process.stderr.write(`No account with the email ${args.email}\n`);
      return 1;
    }
    process.stdout.write(`Demo trip ${tripId} created for ${args.email}\n`);
    return 0;
  } finally {
    await runtime.close();
  }
}

if (require.main === module) {
  void (async () => {
    await import('dotenv/config');
    await import('../../app-config/boot-validate');
    process.exit(await runSeedCommand(process.argv.slice(2)));
  })();
}
