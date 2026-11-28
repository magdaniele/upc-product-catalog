import { Injectable } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Origen del secreto JWT (ADR-0006 #2): el Front lo envía en X-Jwt-Secret en cada
 * petición, incluido el login, y la API firma y valida con ese valor.
 */
@Injectable()
export class JwtSecretPolicy {
  static readonly HEADER = 'x-jwt-secret';

  resolve(request: Request): string | null {
    const value = request.headers[JwtSecretPolicy.HEADER];
    const secret = Array.isArray(value) ? value[0] : value;
    return secret?.trim() ? secret : null;
  }
}
