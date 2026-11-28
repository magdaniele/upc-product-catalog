import { BusinessRuleError } from '../../../shared/domain/domain-error';

/**
 * Código UPC: exactamente 12 dígitos, guardado como texto para conservar los ceros
 * iniciales. El dígito verificador (GS1) no se valida: el enunciado no lo exige (ADR-0004).
 */
export class Upc {
  private static readonly FORMAT = /^[0-9]{12}$/;

  private constructor(readonly value: string) {}

  static isValid(value: string): boolean {
    return Upc.FORMAT.test(value.trim());
  }

  static create(value: string): Upc {
    const normalized = value.trim();
    if (!normalized) {
      throw new BusinessRuleError('upcCode es obligatorio');
    }
    if (!Upc.FORMAT.test(normalized)) {
      throw new BusinessRuleError(
        `upcCode debe tener exactamente 12 dígitos: "${normalized}"`,
      );
    }
    return new Upc(normalized);
  }
}
