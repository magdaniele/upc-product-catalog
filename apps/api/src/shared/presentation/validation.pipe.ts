import { ValidationPipe } from '@nestjs/common';

/**
 * Nivel 1 de validación (ADR-0004): descarta los campos que el DTO no declara, como
 * los de auditoría que envía el Front, y responde 400 con un mensaje por campo.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: false,
    transform: true,
    stopAtFirstError: true,
  });
}
