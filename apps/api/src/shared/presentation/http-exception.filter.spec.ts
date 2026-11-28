import { ArgumentsHost, ForbiddenException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConflictError, NotFoundError } from '../domain/domain-error';
import { ErrorResponse, HttpExceptionFilter } from './http-exception.filter';

interface FakeResponse {
  status(code: number): FakeResponse;
  json(body: ErrorResponse): FakeResponse;
}

function capture(
  exception: unknown,
  exposeDetails = false,
): { status: number; body: ErrorResponse } {
  const result = { status: 0, body: {} as ErrorResponse };
  const response: FakeResponse = {
    status: (code) => {
      result.status = code;
      return response;
    },
    json: (body) => {
      result.body = body;
      return response;
    },
  };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', path: '/products/1' }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  const config = {
    get: () => (exposeDetails ? 'true' : undefined),
  } as unknown as ConfigService;
  new HttpExceptionFilter(config).catch(exception, host);
  return result;
}

describe('HttpExceptionFilter', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('traduce los errores de dominio a su código HTTP', () => {
    expect(capture(new NotFoundError('El producto 1 no existe'))).toMatchObject(
      {
        status: 404,
        body: {
          statusCode: 404,
          error: 'Not Found',
          message: 'El producto 1 no existe',
          path: '/products/1',
        },
      },
    );
    expect(capture(new ConflictError('El UPC ya existe')).status).toBe(409);
  });

  it('respeta las HttpException de Nest', () => {
    expect(capture(new ForbiddenException('Sin permiso')).body).toMatchObject({
      statusCode: 403,
      message: 'Sin permiso',
    });
  });

  it('solo incluye el detalle de un error inesperado con EXPOSE_ERROR_DETAILS=true', () => {
    const hidden = capture(new Error('fallo de conexión'));
    expect(hidden.body).toMatchObject({
      statusCode: 500,
      message: 'Error interno del servidor',
    });
    expect(hidden.body).not.toHaveProperty('detail');

    expect(capture(new Error('fallo de conexión'), true).body.detail).toContain(
      'fallo de conexión',
    );
  });
});
