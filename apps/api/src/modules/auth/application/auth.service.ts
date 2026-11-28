import { Injectable } from '@nestjs/common';
import {
  BusinessRuleError,
  InvalidCredentialsError,
} from '../../../shared/domain/domain-error';
import { Role } from '../../../shared/domain/role';
import {
  emptyWriteCounts,
  WriteCounts,
} from '../../../shared/domain/write-outcome';
import { UserRepository } from '../domain/user.repository';
import { PasswordPolicy } from './password.policy';
import { TokenService } from './token.service';

export interface UserCredentials {
  username: string;
  password: string;
  role: Role;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordPolicy,
    private readonly tokens: TokenService,
  ) {}

  /**
   * Login del enunciado (HU-03): firma el JWT con el secreto recibido e indica si el
   * usuario no existe o si la contraseña es incorrecta (ADR-0006 #6).
   */
  async login(
    username: string,
    password: string,
    secret: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.users.findByUsername(username);
    if (!user) {
      throw new InvalidCredentialsError('El usuario no existe');
    }
    if (!this.passwords.matches(password, user.password)) {
      throw new InvalidCredentialsError('La contraseña es incorrecta');
    }
    const accessToken = await this.tokens.sign(
      { sub: user.id, username: user.username, role: user.role },
      secret,
    );
    return { accessToken };
  }

  /**
   * Alta idempotente de los usuarios iniciales; la ejecuta src/load.ts (HU-01 #6).
   * Si un usuario ya existe, se le dejan la contraseña y el rol configurados.
   */
  async provisionUsers(users: UserCredentials[]): Promise<WriteCounts> {
    const counts = emptyWriteCounts();
    for (const { username, password, role } of users) {
      if (!username.trim() || !password) {
        throw new BusinessRuleError(
          'Cada usuario inicial necesita usuario y contraseña',
        );
      }
      const data = {
        username,
        password: this.passwords.toStored(password),
        role,
      };
      const current = await this.users.findByUsername(username);
      if (!current) {
        await this.users.create(data);
        counts.created++;
      } else if (
        current.role === role &&
        this.passwords.matches(password, current.password)
      ) {
        counts.unchanged++;
      } else {
        await this.users.update(current.id, data);
        counts.updated++;
      }
    }
    return counts;
  }
}
