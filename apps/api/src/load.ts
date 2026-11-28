import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import {
  AuthService,
  UserCredentials,
} from './modules/auth/application/auth.service';
import { AuthModule } from './modules/auth/auth.module';
import {
  CatalogImportService,
  CatalogImportSummary,
} from './modules/catalog-import/application/catalog-import.service';
import { CatalogImportModule } from './modules/catalog-import/catalog-import.module';
import {
  QUARANTINE_REASON_LABELS,
  QuarantinedRow,
} from './modules/catalog-import/domain/quarantine';
import { Role } from './shared/domain/role';
import { WriteCounts } from './shared/domain/write-outcome';

/**
 * Entrada CLI de la carga inicial (HU-01, ADR-0007): `pnpm catalog:load` desde la raíz.
 * Levanta los módulos de Nest sin servidor HTTP, carga el catálogo, crea los usuarios
 * iniciales e imprime el resumen.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    CatalogImportModule,
    AuthModule,
  ],
})
class LoadModule {}

async function load(): Promise<void> {
  const app = await NestFactory.createApplicationContext(LoadModule, {
    logger: ['error', 'warn'],
  });
  try {
    // Se valida antes de empezar: si falta una credencial, no se escribe nada.
    const users = initialUsers(app.get(ConfigService));
    const summary = await app.get(CatalogImportService).run();
    const userCounts = await app.get(AuthService).provisionUsers(users);
    console.log(formatSummary(summary, userCounts));
  } finally {
    await app.close();
  }
}

/** Credenciales de admin y manager desde el entorno, nunca desde el código. */
function initialUsers(config: ConfigService): UserCredentials[] {
  const names = {
    adminUsername: 'SEED_ADMIN_USERNAME',
    adminPassword: 'SEED_ADMIN_PASSWORD',
    managerUsername: 'SEED_MANAGER_USERNAME',
    managerPassword: 'SEED_MANAGER_PASSWORD',
  };
  const missing = Object.values(names).filter((name) => !config.get(name));
  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno para los usuarios iniciales: ${missing.join(', ')}`,
    );
  }
  const value = (name: string) => config.getOrThrow<string>(name);
  return [
    {
      username: value(names.adminUsername),
      password: value(names.adminPassword),
      role: Role.Admin,
    },
    {
      username: value(names.managerUsername),
      password: value(names.managerPassword),
      role: Role.Manager,
    },
  ];
}

function formatSummary(
  summary: CatalogImportSummary,
  users: WriteCounts,
): string {
  const { products, quarantined, warnings, normalizedLines } = summary;
  const loaded = products.created + products.updated + products.unchanged;
  const groups = new Map<string, QuarantinedRow[]>();
  for (const row of quarantined) {
    const label = QUARANTINE_REASON_LABELS[row.reasonCode];
    groups.set(label, [...(groups.get(label) ?? []), row]);
  }
  return [
    `Carga inicial del catálogo: ${summary.source}`,
    `  Filas leídas:   ${summary.totalRows} (${loaded} cargadas, ${quarantined.length} en cuarentena)`,
    `  Categorías:     ${referenceCounts(summary.categories)}`,
    `  Subcategorías:  ${referenceCounts(summary.subCategories)}`,
    `  Productos:      ${loaded} (creados: ${products.created}, actualizados: ${products.updated}, sin cambios: ${products.unchanged})`,
    `  Usuarios:       ${users.created + users.updated + users.unchanged} (creados: ${users.created}, actualizados: ${users.updated}, sin cambios: ${users.unchanged})`,
    `  Normalizadas:   ${normalizedLines.length}${normalizedLines.length > 0 ? ` (líneas ${normalizedLines.join(', ')})` : ''}`,
    `  Advertencias:   ${warnings.length}`,
    ...warnings.map((w) => `    línea ${w.lineNumber}: ${w.message}`),
    `  Cuarentena:     ${quarantined.length}`,
    ...[...groups].flatMap(([label, rows]) => [
      `    ${label} (${rows.length})`,
      ...rows.map((row) => `      línea ${row.lineNumber}: ${row.reason}`),
    ]),
  ].join('\n');
}

function referenceCounts(counts: WriteCounts): string {
  const total = counts.created + counts.unchanged;
  return `${total} (creadas: ${counts.created}, sin cambios: ${counts.unchanged})`;
}

load().catch((error: unknown) => {
  new Logger('CatalogLoad').error(
    'La carga inicial no pudo completarse',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
});
