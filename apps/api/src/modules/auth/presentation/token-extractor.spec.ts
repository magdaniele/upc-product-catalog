import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { JwtSecretPolicy } from './jwt-secret.policy';
import { TokenExtractor } from './token-extractor';

function request(
  headers: Record<string, string> = {},
  body?: Record<string, unknown>,
): Request {
  return { headers, body } as unknown as Request;
}

describe('TokenExtractor', () => {
  const extractor = new TokenExtractor();

  it('lee el token de Authorization: Bearer', () => {
    expect(extractor.extract(request({ authorization: 'Bearer abc' }))).toBe(
      'abc',
    );
  });

  it('lee el token del campo token del body y lo quita del body', () => {
    const body = { token: 'abc', upcCode: '010433218194' };

    expect(extractor.extract(request({}, body))).toBe('abc');
    expect(body).toEqual({ upcCode: '010433218194' });
  });

  it('acepta el mismo token en el header y en el body', () => {
    expect(
      extractor.extract(
        request({ authorization: 'Bearer abc' }, { token: 'abc' }),
      ),
    ).toBe('abc');
  });

  it('responde 401 si el header y el body traen tokens distintos', () => {
    expect(() =>
      extractor.extract(
        request({ authorization: 'Bearer abc' }, { token: 'xyz' }),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('devuelve null si no hay token', () => {
    expect(
      extractor.extract(request({ authorization: 'Basic abc' }, {})),
    ).toBeNull();
    expect(extractor.extract(request())).toBeNull();
  });
});

describe('JwtSecretPolicy', () => {
  const policy = new JwtSecretPolicy();

  it('usa el secreto que llega en X-Jwt-Secret', () => {
    expect(policy.resolve(request({ 'x-jwt-secret': 'secreto' }))).toBe(
      'secreto',
    );
  });

  it('trata un header ausente o vacío como si no existiera', () => {
    expect(policy.resolve(request())).toBeNull();
    expect(policy.resolve(request({ 'x-jwt-secret': '  ' }))).toBeNull();
  });
});
