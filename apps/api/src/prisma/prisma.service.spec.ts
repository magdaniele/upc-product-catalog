import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  const getOrThrow = jest
    .fn()
    .mockReturnValue('postgresql://localhost:5432/test');
  const config = { getOrThrow } as unknown as ConfigService;
  let service: PrismaService;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    service = new PrismaService(config);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('toma la cadena de conexión de DATABASE_URL', () => {
    expect(getOrThrow).toHaveBeenCalledWith('DATABASE_URL');
  });

  it('conecta y verifica la conexión al iniciar el módulo', async () => {
    const connect = jest.spyOn(service, '$connect').mockResolvedValue();
    const query = jest
      .spyOn(service, '$queryRaw')
      .mockResolvedValue([] as never);

    await service.onModuleInit();

    expect(connect).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('propaga el error si PostgreSQL no responde al iniciar', async () => {
    jest.spyOn(service, '$connect').mockResolvedValue();
    jest
      .spyOn(service, '$queryRaw')
      .mockRejectedValue(new Error('connect ECONNREFUSED'));

    await expect(service.onModuleInit()).rejects.toThrow('ECONNREFUSED');
  });

  it('cierra la conexión al destruir el módulo', async () => {
    const disconnect = jest.spyOn(service, '$disconnect').mockResolvedValue();

    await service.onModuleDestroy();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
