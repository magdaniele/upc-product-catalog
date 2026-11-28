import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/modules/auth/application/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role } from '../src/shared/domain/role';
import {
  createIsolatedDatabase,
  IsolatedDatabase,
} from './support/isolated-database';

// API completa (HU-02, HU-03 y HU-04) contra PostgreSQL, en un esquema temporal.

const SECRET = 'secreto-del-front';
const ADMIN = { username: 'admin@e2e.local', password: 'Admin-e2e-1' };
const MANAGER = { username: 'manager@e2e.local', password: 'Manager-e2e-1' };
const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

interface ProductBody {
  id: string;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

interface ErrorBody {
  statusCode: number;
  message: string | string[];
}

const newProduct = (upcCode: string) => ({
  upcCode,
  upcDescription: 'Agua Mineral 1.5L',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
});

describe('API del catálogo (e2e)', () => {
  let app: INestApplication<App>;
  let db: IsolatedDatabase;
  let adminToken: string;
  let managerToken: string;
  let seededId: string;

  const api = () => request(app.getHttpServer());
  /** GET con Bearer, como pide el enunciado para las consultas. */
  const withBearer = (test: request.Test, token: string) =>
    test.set('X-Jwt-Secret', SECRET).auth(token, { type: 'bearer' });
  const message = (response: request.Response) =>
    (response.body as ErrorBody).message;

  async function login(user: typeof ADMIN): Promise<string> {
    const response = await api()
      .get('/auth/login')
      .query(user)
      .set('X-Jwt-Secret', SECRET)
      .expect(200);
    return (response.body as { accessToken: string }).accessToken;
  }

  beforeAll(async () => {
    db = await createIsolatedDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();

    await app.get(AuthService).provisionUsers([
      { ...ADMIN, role: Role.Admin },
      { ...MANAGER, role: Role.Manager },
    ]);
    await db.prisma.category.createMany({
      data: [{ code: 'BEB' }, { code: 'LAC' }],
    });
    await db.prisma.subCategory.createMany({
      data: [
        { code: 'BEB-AGU', categoryCode: 'BEB' },
        { code: 'LAC-LEC', categoryCode: 'LAC' },
      ],
    });
    ({ id: seededId } = await db.prisma.product.create({
      data: {
        sourceId: 2,
        upcCode: '778100434956',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: new Date('2026-01-19T13:52:50Z'),
        updatedDate: new Date('2026-01-31T14:36:50Z'),
        addedBy: 'mrivera',
        modifiedBy: 'kmartinez',
      },
    }));
    adminToken = await login(ADMIN);
    managerToken = await login(MANAGER);
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    await db?.drop();
  });

  describe('HU-03 · autenticación', () => {
    it('GET /auth/login devuelve un JWT HS256 firmado con X-Jwt-Secret, con el rol y sin expiración', () => {
      const jwt = new JwtService();
      const { header, payload } = jwt.decode<{
        header: { alg: string };
        payload: Record<string, unknown>;
      }>(adminToken, { complete: true });

      expect(header.alg).toBe('HS256');
      expect(payload).toMatchObject({
        username: ADMIN.username,
        role: 'admin',
      });
      expect(payload).not.toHaveProperty('exp');
      expect(() => {
        jwt.verify(adminToken, { secret: SECRET, algorithms: ['HS256'] });
      }).not.toThrow();
    });

    it('indica si el usuario no existe o si la contraseña es incorrecta (401)', async () => {
      const unknownUser = await api()
        .get('/auth/login')
        .query({ username: 'nadie@e2e.local', password: 'x' })
        .set('X-Jwt-Secret', SECRET)
        .expect(401);
      expect(message(unknownUser)).toBe('El usuario no existe');

      const wrongPassword = await api()
        .get('/auth/login')
        .query({ username: ADMIN.username, password: 'incorrecta' })
        .set('X-Jwt-Secret', SECRET)
        .expect(401);
      expect(message(wrongPassword)).toBe('La contraseña es incorrecta');
    });

    it('exige X-Jwt-Secret y los parámetros del login (400)', async () => {
      const noSecret = await api().get('/auth/login').query(ADMIN).expect(400);
      expect(message(noSecret)).toBe('Falta el header X-Jwt-Secret');

      const noPassword = await api()
        .get('/auth/login')
        .query({ username: ADMIN.username })
        .set('X-Jwt-Secret', SECRET)
        .expect(400);
      expect(message(noPassword)).toEqual(['password es obligatorio']);
    });

    it('responde 401 sin token, con un token inválido, con otro secreto o sin X-Jwt-Secret', async () => {
      await api().get('/products').set('X-Jwt-Secret', SECRET).expect(401);
      await api().get('/categories').set('X-Jwt-Secret', SECRET).expect(401);
      await withBearer(api().get('/products'), 'no-es-un-jwt').expect(401);
      await api()
        .get('/products')
        .set('X-Jwt-Secret', 'otro-secreto')
        .auth(adminToken, { type: 'bearer' })
        .expect(401);
      const noSecret = await api()
        .get('/products')
        .auth(adminToken, { type: 'bearer' })
        .expect(401);
      expect(message(noSecret)).toBe('Falta el header X-Jwt-Secret');
    });

    it('acepta el token en el body al escribir y responde 401 si no coincide con el del header', async () => {
      await api()
        .post('/products')
        .set('X-Jwt-Secret', SECRET)
        .send({ token: adminToken, ...newProduct('731135748917') })
        .expect(201);

      const mismatch = await api()
        .post('/products')
        .set('X-Jwt-Secret', SECRET)
        .auth(adminToken, { type: 'bearer' })
        .send({ token: managerToken, ...newProduct('779694383828') })
        .expect(401);
      expect(message(mismatch)).toBe(
        'El token del body no coincide con el del header Authorization',
      );
    });
  });

  describe('HU-04 · roles', () => {
    it('el manager consulta productos y categorías', async () => {
      await withBearer(api().get('/products'), managerToken).expect(200);
      await withBearer(api().get(`/products/${seededId}`), managerToken).expect(
        200,
      );
      await withBearer(api().get('/categories'), managerToken).expect(200);
      await withBearer(
        api().get('/categories/LAC/subcategories'),
        managerToken,
      ).expect(200);
    });

    it('el manager recibe 403 al crear, editar o eliminar', async () => {
      const body = { token: managerToken, ...newProduct('641395376723') };
      await api()
        .post('/products')
        .set('X-Jwt-Secret', SECRET)
        .send(body)
        .expect(403);
      await api()
        .put(`/products/${seededId}`)
        .set('X-Jwt-Secret', SECRET)
        .send(body)
        .expect(403);
      await api()
        .patch(`/products/${seededId}`)
        .set('X-Jwt-Secret', SECRET)
        .send(body)
        .expect(403);
      await withBearer(
        api().get(`/products/${seededId}/delete`),
        managerToken,
      ).expect(403);
      await api()
        .delete(`/products/${seededId}`)
        .set('X-Jwt-Secret', SECRET)
        .send({ token: managerToken })
        .expect(403);
      await withBearer(api().get(`/products/${seededId}`), adminToken).expect(
        200,
      );
    });
  });

  describe('HU-02 · productos', () => {
    it('GET /products lista los productos con fechas UTC sin milisegundos', async () => {
      const response = await withBearer(
        api().get('/products'),
        adminToken,
      ).expect(200);
      const products = response.body as ProductBody[];
      const seeded = products.find((product) => product.id === seededId);

      expect(seeded).toMatchObject({
        upcCode: '778100434956',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: '2026-01-19T13:52:50Z',
        updatedDate: '2026-01-31T14:36:50Z',
        addedBy: 'mrivera',
        modifiedBy: 'kmartinez',
      });
    });

    it('GET /products/:id devuelve el producto y 404 si no existe', async () => {
      await withBearer(api().get(`/products/${seededId}`), adminToken).expect(
        200,
      );

      const missing = await withBearer(
        api().get('/products/00000000-0000-4000-8000-000000000000'),
        adminToken,
      ).expect(404);
      expect(message(missing)).toBe(
        'El producto 00000000-0000-4000-8000-000000000000 no existe',
      );
      await withBearer(api().get('/products/123'), adminToken).expect(404);
    });

    it('POST /products crea el producto; la auditoría la fija el servidor', async () => {
      const response = await api()
        .post('/products')
        .set('X-Jwt-Secret', SECRET)
        .send({
          token: adminToken,
          ...newProduct('010433218194'),
          addedBy: 'otro',
          modifiedBy: 'otro',
          dateAdded: '2000-01-01T00:00:00Z',
          updatedDate: '2000-01-01T00:00:00Z',
        })
        .expect(201);
      const created = response.body as ProductBody;

      expect(created).toMatchObject({
        upcCode: '010433218194',
        addedBy: ADMIN.username,
        modifiedBy: ADMIN.username,
      });
      expect(created.dateAdded).toMatch(UTC_ISO);
      expect(created.dateAdded).not.toBe('2000-01-01T00:00:00Z');
      expect(created.updatedDate).toBe(created.dateAdded);
    });

    it.each([
      ['sin upcCode', { upcCode: undefined }, 'upcCode es obligatorio'],
      [
        'con un UPC de 11 dígitos',
        { upcCode: '10433218194' },
        'upcCode debe tener exactamente 12 dígitos',
      ],
      ['sin categoryCode', { categoryCode: '' }, 'categoryCode es obligatorio'],
      [
        'sin subCategoryCode',
        { subCategoryCode: undefined },
        'subCategoryCode es obligatorio',
      ],
    ])(
      'POST /products %s responde 400 e indica el campo',
      async (_caso, change, expected) => {
        const response = await api()
          .post('/products')
          .set('X-Jwt-Secret', SECRET)
          .send({ token: adminToken, ...newProduct('863794026546'), ...change })
          .expect(400);
        expect(message(response)).toContain(expected);
      },
    );

    it('POST /products rechaza un UPC existente (409) y una subcategoría de otra categoría (400)', async () => {
      const duplicated = await withBearer(api().post('/products'), adminToken)
        .send(newProduct('778100434956'))
        .expect(409);
      expect(message(duplicated)).toBe('El UPC 778100434956 ya existe');

      const mismatch = await withBearer(api().post('/products'), adminToken)
        .send({ ...newProduct('166978480180'), subCategoryCode: 'LAC-LEC' })
        .expect(400);
      expect(message(mismatch)).toBe(
        'La subcategoría LAC-LEC no pertenece a la categoría BEB',
      );
    });

    it('PUT y PATCH actualizan; dateAdded y addedBy se conservan', async () => {
      const put = await withBearer(
        api().put(`/products/${seededId}`),
        adminToken,
      )
        .send({
          upcCode: '778100434956',
          upcDescription: 'Leche Entera 1L Pack 6',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        })
        .expect(200);
      expect(put.body as ProductBody).toMatchObject({
        upcDescription: 'Leche Entera 1L Pack 6',
        dateAdded: '2026-01-19T13:52:50Z',
        addedBy: 'mrivera',
        modifiedBy: ADMIN.username,
      });

      const patch = await api()
        .patch(`/products/${seededId}`)
        .set('X-Jwt-Secret', SECRET)
        .send({
          token: adminToken,
          upcCode: '778100434956',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        })
        .expect(200);
      expect((patch.body as ProductBody).upcDescription).toBe(
        'Leche Entera 1L Pack 6',
      );

      await withBearer(
        api().put('/products/00000000-0000-4000-8000-000000000000'),
        adminToken,
      )
        .send(newProduct('600133890832'))
        .expect(404);
    });

    it('GET /products/:id/delete y DELETE /products/:id eliminan el producto', async () => {
      const first = await withBearer(api().post('/products'), adminToken)
        .send(newProduct('600133890832'))
        .expect(201);
      const second = await withBearer(api().post('/products'), adminToken)
        .send(newProduct('235116155942'))
        .expect(201);
      const firstId = (first.body as ProductBody).id;
      const secondId = (second.body as ProductBody).id;

      await withBearer(
        api().get(`/products/${firstId}/delete`),
        adminToken,
      ).expect(200);
      await api()
        .delete(`/products/${secondId}`)
        .set('X-Jwt-Secret', SECRET)
        .send({ token: adminToken })
        .expect(200);

      await withBearer(api().get(`/products/${firstId}`), adminToken).expect(
        404,
      );
      await withBearer(
        api().get(`/products/${secondId}/delete`),
        adminToken,
      ).expect(404);
    });
  });

  describe('HU-02 · categorías y subcategorías', () => {
    it('GET /categories y GET /categories/:categoryCode/subcategories', async () => {
      const categories = await withBearer(
        api().get('/categories'),
        adminToken,
      ).expect(200);
      expect(categories.body).toEqual([
        { code: 'BEB', name: null },
        { code: 'LAC', name: null },
      ]);

      const subcategories = await withBearer(
        api().get('/categories/LAC/subcategories'),
        adminToken,
      ).expect(200);
      expect(subcategories.body).toEqual([
        { code: 'LAC-LEC', categoryCode: 'LAC' },
      ]);

      const missing = await withBearer(
        api().get('/categories/XXX/subcategories'),
        adminToken,
      ).expect(404);
      expect(message(missing)).toBe('La categoría XXX no existe');
    });
  });
});
