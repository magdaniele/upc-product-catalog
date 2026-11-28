import { Role } from './role';

/** Usuario que hace la petición, tomado del JWT. */
export interface AuthenticatedUser {
  id: string;
  username: string;
  role: Role;
}
