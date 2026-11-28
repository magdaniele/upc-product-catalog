import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { isRole } from '../../../shared/domain/role';
import { TokenPayload, TokenService } from '../application/token.service';

/**
 * HS256 con @nestjs/jwt. El secreto llega en cada llamada porque lo decide el Front
 * (ADR-0006 #2). Sin JWT_EXPIRES_IN el token no expira, como pide el enunciado.
 */
@Injectable()
export class JwtTokenService implements TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  sign(payload: TokenPayload, secret: string): Promise<string> {
    const options: JwtSignOptions = { secret, algorithm: 'HS256' };
    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN');
    if (expiresIn) {
      options.expiresIn = expiresIn as JwtSignOptions['expiresIn'];
    }
    return this.jwt.signAsync({ ...payload }, options);
  }

  async verify(token: string, secret: string): Promise<TokenPayload> {
    const { sub, username, role } = await this.jwt.verifyAsync<
      Partial<Record<keyof TokenPayload, unknown>>
    >(token, { secret, algorithms: ['HS256'] });
    if (
      typeof sub !== 'string' ||
      typeof username !== 'string' ||
      !isRole(role)
    ) {
      throw new Error('El token no tiene el contenido esperado');
    }
    return { sub, username, role };
  }
}
