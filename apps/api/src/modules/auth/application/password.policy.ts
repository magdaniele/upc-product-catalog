/** Puerto técnico: cómo se guardan y se comparan las contraseñas (ADR-0006 #5). */
export abstract class PasswordPolicy {
  abstract toStored(password: string): string;

  abstract matches(password: string, stored: string): boolean;
}
