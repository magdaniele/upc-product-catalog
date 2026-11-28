import { Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  DATABASE_CHECK_TIMEOUT_MS,
  PrismaDatabaseHealthIndicator,
} from './prisma-database-health.indicator';

describe('PrismaDatabaseHealthIndicator', () => {
  const queryRaw = jest.fn<Promise<unknown>, []>();
  const indicator = new PrismaDatabaseHealthIndicator({
    $queryRaw: queryRaw,
  } as unknown as PrismaService);
  let warn: jest.SpyInstance;

  beforeEach(() => {
    queryRaw.mockReset();
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('devuelve true si SELECT 1 responde', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    await expect(indicator.isUp()).resolves.toBe(true);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('devuelve false, sin lanzar, si PostgreSQL rechaza la conexión', async () => {
    queryRaw.mockRejectedValue(
      new Error('connect ECONNREFUSED 127.0.0.1:5432'),
    );

    await expect(indicator.isUp()).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ECONNREFUSED'));
  });

  it('registra el código del error cuando el driver no da mensaje', async () => {
    queryRaw.mockRejectedValue(
      Object.assign(new Error(''), { code: 'ECONNREFUSED' }),
    );

    await expect(indicator.isUp()).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith('PostgreSQL no responde: ECONNREFUSED');
  });

  it('registra en una sola línea los mensajes de Prisma de varias líneas', async () => {
    queryRaw.mockRejectedValue(
      new Error(
        '\nInvalid `prisma.$queryRaw()` invocation:\n\n\nRaw query failed.',
      ),
    );

    await expect(indicator.isUp()).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      'PostgreSQL no responde: Invalid `prisma.$queryRaw()` invocation: Raw query failed.',
    );
  });

  it('devuelve false si PostgreSQL no responde a tiempo', async () => {
    jest.useFakeTimers();
    queryRaw.mockReturnValue(new Promise(() => undefined));

    const result = indicator.isUp();
    await jest.advanceTimersByTimeAsync(DATABASE_CHECK_TIMEOUT_MS);

    await expect(result).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(`${DATABASE_CHECK_TIMEOUT_MS} ms`),
    );
  });
});
