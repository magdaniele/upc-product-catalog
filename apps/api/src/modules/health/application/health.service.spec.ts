import { DatabaseHealthIndicator } from './database-health.indicator';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const service = (databaseUp: boolean) =>
    new HealthService({
      isUp: () => Promise.resolve(databaseUp),
    } satisfies DatabaseHealthIndicator);

  it('informa ok si la base de datos responde', async () => {
    const before = Date.now();

    const report = await service(true).check();

    expect(report).toMatchObject({ status: 'ok', api: 'up', database: 'up' });
    expect(report.timestamp.getTime()).toBeGreaterThanOrEqual(before);
    expect(report.timestamp.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('informa error si la base de datos no responde, aunque la API siga arriba', async () => {
    expect(await service(false).check()).toMatchObject({
      status: 'error',
      api: 'up',
      database: 'down',
    });
  });
});
