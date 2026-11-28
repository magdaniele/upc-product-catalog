import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { DatabaseHealthIndicator } from './application/database-health.indicator';
import { HealthService } from './application/health.service';
import { PrismaDatabaseHealthIndicator } from './infrastructure/prisma-database-health.indicator';
import { HealthController } from './presentation/health.controller';

/** Monitoreo de salud (HU-E2): estado de la API y de PostgreSQL en GET /health. */
@Module({
  imports: [PrismaModule],
  controllers: [HealthController],
  providers: [
    HealthService,
    {
      provide: DatabaseHealthIndicator,
      useClass: PrismaDatabaseHealthIndicator,
    },
  ],
})
export class HealthModule {}
