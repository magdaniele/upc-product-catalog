import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../../../shared/domain/role';
import { TokenPayload } from '../application/token.service';
import { JwtTokenService } from './jwt-token.service';

const payload: TokenPayload = {
  sub: 'id-1',
  username: 'admin@prueba.local',
  role: Role.Admin,
};

function tokenService(env: Record<string, string> = {}): JwtTokenService {
  return new JwtTokenService(new JwtService(), {
    get: (key: string) => env[key],
  } as unknown as ConfigService);
}

interface DecodedToken {
  header: { alg: string };
  payload: Record<string, unknown>;
}

describe('JwtTokenService', () => {
  const jwt = new JwtService();

  it('firma con HS256, incluye el rol y no pone expiración', async () => {
    const token = await tokenService().sign(payload, 'secreto-del-front');

    const decoded = jwt.decode<DecodedToken>(token, { complete: true });
    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload).toMatchObject({ ...payload });
    expect(decoded.payload).not.toHaveProperty('exp');
  });

  it('verifica con el mismo secreto y devuelve el contenido', async () => {
    const tokens = tokenService();
    const token = await tokens.sign(payload, 'secreto-del-front');

    await expect(tokens.verify(token, 'secreto-del-front')).resolves.toEqual(
      payload,
    );
  });

  it('rechaza un token firmado con otro secreto', async () => {
    const tokens = tokenService();
    const token = await tokens.sign(payload, 'secreto-del-front');

    await expect(tokens.verify(token, 'otro-secreto')).rejects.toThrow();
  });

  it('rechaza un algoritmo distinto de HS256', async () => {
    const token = jwt.sign({ ...payload }, { secret: 's', algorithm: 'HS512' });

    await expect(tokenService().verify(token, 's')).rejects.toThrow();
  });

  it('rechaza un token sin un rol válido', async () => {
    const token = jwt.sign(
      { sub: 'id-1', username: 'x', role: 'superuser' },
      { secret: 's', algorithm: 'HS256' },
    );

    await expect(tokenService().verify(token, 's')).rejects.toThrow(
      'El token no tiene el contenido esperado',
    );
  });

  it('expira solo si se configura JWT_EXPIRES_IN', async () => {
    const token = await tokenService({ JWT_EXPIRES_IN: '1h' }).sign(
      payload,
      's',
    );

    const decoded = jwt.decode<{ iat: number; exp: number }>(token);
    expect(decoded.exp - decoded.iat).toBe(3600);
  });
});
