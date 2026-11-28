import { BusinessRuleError } from '../../../shared/domain/domain-error';
import { Upc } from './upc';

describe('Upc', () => {
  it('acepta 12 dígitos y conserva los ceros iniciales', () => {
    expect(Upc.create('010433218194').value).toBe('010433218194');
  });

  it('recorta los espacios exteriores', () => {
    expect(Upc.create(' 863794026546 ').value).toBe('863794026546');
  });

  it('no valida el dígito verificador (Id 106 del CSV)', () => {
    expect(Upc.create('600133890832').value).toBe('600133890832');
  });

  it.each([
    ['11 dígitos', '10433218194'],
    ['notación científica', '4.24E+11'],
    ['una letra', '32871O122691'],
    ['13 dígitos', '1234567890123'],
    ['un valor vacío', ''],
  ])('rechaza un UPC con %s', (_caso, value) => {
    expect(() => Upc.create(value)).toThrow(BusinessRuleError);
    expect(Upc.isValid(value)).toBe(false);
  });
});
