import { Injectable } from '@nestjs/common';
import { DatabaseHealthIndicator } from './database-health.indicator';

export type ComponentStatus = 'up' | 'down';

/** Estado de la API y de la base de datos (HU-E2). */
export interface HealthReport {
  /** ok solo si todos los componentes están arriba. */
  status: 'ok' | 'error';
  /** Si este código se ejecuta, la API responde. */
  api: ComponentStatus;
  database: ComponentStatus;
  timestamp: Date;
}

@Injectable()
export class HealthService {
  constructor(private readonly database: DatabaseHealthIndicator) {}

  async check(): Promise<HealthReport> {
    const database: ComponentStatus = (await this.database.isUp())
      ? 'up'
      : 'down';
    return {
      status: database === 'up' ? 'ok' : 'error',
      api: 'up',
      database,
      timestamp: new Date(),
    };
  }
}
