import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../../shared/domain/role';
import {
  AuthenticatedRequest,
  ROLES_KEY,
} from '../../../shared/presentation/auth.decorators';

/** Guard global: si el endpoint declara @Roles(), el usuario debe tener uno de ellos (403). */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles?.length) {
      return true;
    }
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user && roles.includes(user.role)) {
      return true;
    }
    throw new ForbiddenException(
      'Tu rol no permite crear, editar ni eliminar productos',
    );
  }
}
