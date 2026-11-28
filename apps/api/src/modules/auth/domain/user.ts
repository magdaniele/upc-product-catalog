import { Role } from '../../../shared/domain/role';

/** Usuario de la API. La contraseña está en la forma que decide PasswordPolicy. */
export interface User {
  id: string;
  username: string;
  password: string;
  role: Role;
}

export type UserData = Omit<User, 'id'>;
