import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../domain/authenticated-user';
import { Role } from '../domain/role';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

/** El endpoint no exige token (login). Todos los demás sí (ADR-0006). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Roles que pueden usar el endpoint; los demás reciben 403. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Usuario autenticado por JwtAuthGuard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
