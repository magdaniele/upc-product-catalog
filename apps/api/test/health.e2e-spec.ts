import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createIsolatedDatabase,
  IsolatedDatabase,
} from './support/isolated-database';

// HU-E2: GET /health con PostgreSQL disponible y con PostgreSQL inalcanzable.

const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

async function createApp(prisma: PrismaClient): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  await app.init();
  return app;
}

describe('GET /health (e2e)', () => {
  describe('con PostgreSQL disponible', () => {
    let db: IsolatedDatabase;
    let app: INestApplication<App>;

    beforeAll(async () => {
      db = await createIsolatedDatabase();
      app = await createApp(db.prisma);
    }, 30_000);

    afterAll(async () => {
      await app?.close();
      await db?.drop();
    });

    it('responde 200 sin token ni X-Jwt-Secret, con el estado de la API y de la base de datos', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'ok',
        api: 'up',
        database: 'up',
        timestamp: expect.stringMatching(UTC_ISO) as unknown,
      });
      expect(response.headers['cache-control']).toBe('no-store');
    });
  });

  describe('con PostgreSQL inalcanzable', () => {
    let unreachable: PrismaClient;
    let app: INestApplication<App>;

    beforeAll(async () => {
      // Puerto 1: nada escucha ahí, así que la conexión se rechaza de inmediato.
      unreachable = new PrismaClient({
        adapter: new PrismaPg({
          connectionString: 'postgresql://nadie:nada@127.0.0.1:1/ninguna',
          connectionTimeoutMillis: 1_000,
        }),
      });
      app = await createApp(unreachable);
    }, 30_000);

    afterAll(async () => {
      await app?.close();
      await unreachable?.$disconnect();
    });

    it('responde 503 e indica que la base de datos no está disponible', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(503);

      expect(response.body).toEqual({
        status: 'error',
        api: 'up',
        database: 'down',
        timestamp: expect.stringMatching(UTC_ISO) as unknown,
      });
    });
  });
});
