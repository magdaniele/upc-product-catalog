import { Role } from '../../../shared/domain/role';

/** Contenido del JWT; el enunciado exige que incluya el rol (HU-03 #1). */
export interface TokenPayload {
  sub: string;
  username: string;
  role: Role;
}

/** Puerto técnico: firma y verificación HS256 con el secreto que envía el Front. */
export abstract class TokenService {
  abstract sign(payload: TokenPayload, secret: string): Promise<string>;

  /** Rechaza el token si la firma, el algoritmo o el contenido no son válidos. */
  abstract verify(token: string, secret: string): Promise<TokenPayload>;
}
