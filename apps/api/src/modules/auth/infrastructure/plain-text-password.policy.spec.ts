import { PlainTextPasswordPolicy } from './plain-text-password.policy';

describe('PlainTextPasswordPolicy', () => {
  const policy = new PlainTextPasswordPolicy();

  it('guarda la contraseña legible, como exige el enunciado', () => {
    expect(policy.toStored('Admin123!')).toBe('Admin123!');
  });

  it('compara contraseñas de cualquier longitud', () => {
    expect(policy.matches('Admin123!', 'Admin123!')).toBe(true);
    expect(policy.matches('admin123!', 'Admin123!')).toBe(false);
    expect(policy.matches('Admin123!!', 'Admin123!')).toBe(false);
    expect(policy.matches('', 'Admin123!')).toBe(false);
  });
});
