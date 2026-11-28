import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

const BEARER = /^Bearer\s+(\S+)\s*$/i;

/**
 * Transporte del token (ADR-0006 #4): el enunciado lo pone en Authorization: Bearer
 * en los GET y en el campo token del body al crear, editar y eliminar. Se aceptan los
 * dos en cualquier endpoint protegido; si llegan ambos y son distintos, 401.
 */
@Injectable()
export class TokenExtractor {
  extract(request: Request): string | null {
    const bearer =
      BEARER.exec(request.headers.authorization ?? '')?.[1] ?? null;
    const body = request.body as Record<string, unknown> | undefined;
    let bodyToken: string | null = null;
    if (body && typeof body === 'object' && 'token' in body) {
      bodyToken =
        typeof body.token === 'string' ? body.token.trim() || null : null;
      // El token no forma parte del producto: se descarta antes de validar el DTO.
      delete body.token;
    }
    if (bearer && bodyToken && bearer !== bodyToken) {
      throw new UnauthorizedException(
        'El token del body no coincide con el del header Authorization',
      );
    }
    return bearer ?? bodyToken;
  }
}
