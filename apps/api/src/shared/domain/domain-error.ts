/**
 * Error de una regla de negocio. Domain y application lo lanzan sin conocer HTTP;
 * el filtro global lo traduce al código correspondiente (ADR-0005).
 */
export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Datos que incumplen una regla de negocio (400). */
export class BusinessRuleError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}

/** El recurso no existe (404). */
export class NotFoundError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}

/** El estado actual impide la operación; por ejemplo, un UPC ya registrado (409). */
export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}

/** Usuario o contraseña incorrectos en el login (401). */
export class InvalidCredentialsError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
