/** Roles del enunciado: admin consulta y modifica; manager solo consulta (HU-03 y HU-04). */
export enum Role {
  Admin = 'admin',
  Manager = 'manager',
}

export function isRole(value: unknown): value is Role {
  return Object.values<unknown>(Role).includes(value);
}
