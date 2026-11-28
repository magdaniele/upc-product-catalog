import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { DatabaseHealthIndicator } from '../application/database-health.indicator';

/**
 * Tiempo máximo de la consulta. Es menor que el timeout habitual de un healthcheck de
 * Docker, para que /health responda 503 antes de que el healthcheck se rinda.
 */
export const DATABASE_CHECK_TIMEOUT_MS = 2_000;

/** Comprueba PostgreSQL con `SELECT 1`, la misma consulta que valida la conexión al arrancar. */
@Injectable()
export class PrismaDatabaseHealthIndicator implements DatabaseHealthIndicator {
  private readonly logger = new Logger(PrismaDatabaseHealthIndicator.name);

  constructor(private readonly prisma: PrismaService) {}

  async isUp(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(new Error(`sin respuesta en ${DATABASE_CHECK_TIMEOUT_MS} ms`)),
        DATABASE_CHECK_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
      return true;
    } catch (error) {
      this.logger.warn(`PostgreSQL no responde: ${describeError(error)}`);
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Mensaje del error en una sola línea: los de Prisma empiezan con un salto de línea.
 * Si no hay mensaje, se usa el código o el nombre del error.
 */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const code = (error as { code?: unknown }).code;
  const message = error.message.replace(/\s+/g, ' ').trim();
  return message || (typeof code === 'string' && code ? code : error.name);
}
