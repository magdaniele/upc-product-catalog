import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../../shared/presentation/auth.decorators';
import { toUtcIsoString } from '../../../shared/presentation/utc-date';
import { ComponentStatus, HealthService } from '../application/health.service';

/** Respuesta de GET /health, con la fecha en UTC ISO 8601 como el resto de la API. */
export interface HealthResponse {
  status: 'ok' | 'error';
  api: ComponentStatus;
  database: ComponentStatus;
  timestamp: string;
}

/**
 * GET /health (HU-E2): estado de la API y de PostgreSQL. Es público para que lo use el
 * healthcheck de Docker Compose. Responde 200 si todo está arriba y 503 si la base de
 * datos no responde.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Public()
  @Get()
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthResponse> {
    const report = await this.health.check();
    response
      .status(
        report.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE,
      )
      .setHeader('Cache-Control', 'no-store');
    return { ...report, timestamp: toUtcIsoString(report.timestamp) };
  }
}
