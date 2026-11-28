import { createHash, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PasswordPolicy } from '../application/password.policy';

/**
 * El enunciado exige que soporte pueda leer la contraseña en la base de datos, así que
 * se guarda tal cual (ADR-0006 #5). Cambiarla por un hash necesita autorización.
 */
@Injectable()
export class PlainTextPasswordPolicy implements PasswordPolicy {
  toStored(password: string): string {
    return password;
  }

  /** Comparación en tiempo constante: los digest igualan las longitudes. */
  matches(password: string, stored: string): boolean {
    return timingSafeEqual(digest(password), digest(stored));
  }
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}
