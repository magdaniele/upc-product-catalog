import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { PrismaClient } from '../../src/generated/prisma/client';

const API_ROOT = join(__dirname, '..', '..');
const MIGRATIONS_DIR = join(API_ROOT, 'prisma', 'migrations');

export interface IsolatedDatabase {
  schema: string;
  prisma: PrismaClient;
  drop(): Promise<void>;
}

/**
 * Crea un esquema temporal en el PostgreSQL de DATABASE_URL (apps/api/.env) y aplica
 * en él las migraciones de prisma/migrations tal como están. No toca el esquema public.
 */
export async function createIsolatedDatabase(): Promise<IsolatedDatabase> {
  config({ path: join(API_ROOT, '.env'), quiet: true });
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'Falta DATABASE_URL: estas pruebas necesitan PostgreSQL en marcha',
    );
  }
  const schema = `jest_${randomUUID().replaceAll('-', '')}`;
  const prisma = new PrismaClient({
    adapter: new PrismaPg(
      { connectionString: url, connectionTimeoutMillis: 5_000 },
      { schema },
    ),
  });

  await prisma.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
      for (const statement of migrationStatements()) {
        await tx.$executeRawUnsafe(statement);
      }
    },
    { timeout: 20_000 },
  );

  return {
    schema,
    prisma,
    async drop() {
      await prisma.$executeRawUnsafe(
        `DROP SCHEMA IF EXISTS "${schema}" CASCADE`,
      );
      await prisma.$disconnect();
    },
  };
}

/** Sentencias de todas las migraciones, en orden y sin comentarios. */
function migrationStatements(): string[] {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .flatMap((name) =>
      readFileSync(join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8')
        .replace(/^\s*--.*$/gm, '')
        .split(/;\s*$/m)
        .map((statement) => statement.trim())
        .filter((statement) => statement.length > 0),
    );
}
