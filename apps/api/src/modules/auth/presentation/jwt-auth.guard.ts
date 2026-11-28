import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  AuthenticatedRequest,
  IS_PUBLIC_KEY,
} from '../../../shared/presentation/auth.decorators';
import { TokenService } from '../application/token.service';
import { JwtSecretPolicy } from './jwt-secret.policy';
import { TokenExtractor } from './token-extractor';

/** Guard global: todo endpoint exige un JWT válido, salvo los marcados con @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly extractor: TokenExtractor,
    private readonly secrets: JwtSecretPolicy,
    private readonly tokens: TokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractor.extract(request);
    if (!token) {
      throw new UnauthorizedException('Falta el token de acceso');
    }
    const secret = this.secrets.resolve(request);
    if (!secret) {
      throw new UnauthorizedException('Falta el header X-Jwt-Secret');
    }
    try {
      const payload = await this.tokens.verify(token, secret);
      request.user = {
        id: payload.sub,
        username: payload.username,
        role: payload.role,
      };
    } catch {
      throw new UnauthorizedException('El token no es válido');
    }
    return true;
  }
}
