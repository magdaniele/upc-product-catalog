import { InvalidCredentialsError } from '../../../shared/domain/domain-error';
import { Role } from '../../../shared/domain/role';
import { User, UserData } from '../domain/user';
import { UserRepository } from '../domain/user.repository';
import { PlainTextPasswordPolicy } from '../infrastructure/plain-text-password.policy';
import { AuthService, UserCredentials } from './auth.service';
import { TokenPayload, TokenService } from './token.service';

class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, User>();

  findByUsername(username: string): Promise<User | null> {
    return Promise.resolve(this.users.get(username) ?? null);
  }

  create(user: UserData): Promise<void> {
    this.users.set(user.username, { id: `id-${this.users.size + 1}`, ...user });
    return Promise.resolve();
  }

  update(id: string, user: UserData): Promise<void> {
    this.users.set(user.username, { id, ...user });
    return Promise.resolve();
  }
}

const admin: UserCredentials = {
  username: 'admin@prueba.local',
  password: 'Admin123!',
  role: Role.Admin,
};
const manager: UserCredentials = {
  username: 'manager@prueba.local',
  password: 'Manager123!',
  role: Role.Manager,
};

describe('AuthService', () => {
  const sign = jest.fn((payload: TokenPayload, secret: string) =>
    Promise.resolve(`${payload.username}|${payload.role}|${secret}`),
  );
  let users: InMemoryUserRepository;
  let service: AuthService;

  beforeEach(async () => {
    sign.mockClear();
    users = new InMemoryUserRepository();
    service = new AuthService(users, new PlainTextPasswordPolicy(), {
      sign,
    } as unknown as TokenService);
    await service.provisionUsers([admin]);
  });

  it('firma el token con el secreto recibido e incluye el rol', async () => {
    await expect(
      service.login(admin.username, admin.password, 'secreto-del-front'),
    ).resolves.toEqual({
      accessToken: 'admin@prueba.local|admin|secreto-del-front',
    });
    expect(sign).toHaveBeenCalledWith(
      { sub: 'id-1', username: admin.username, role: Role.Admin },
      'secreto-del-front',
    );
  });

  it('indica si el usuario no existe', async () => {
    await expect(
      service.login('nadie@prueba.local', 'x', 'secreto'),
    ).rejects.toThrow(new InvalidCredentialsError('El usuario no existe'));
  });

  it('indica si la contraseña es incorrecta', async () => {
    await expect(
      service.login(admin.username, 'admin123!', 'secreto'),
    ).rejects.toThrow(
      new InvalidCredentialsError('La contraseña es incorrecta'),
    );
    expect(sign).not.toHaveBeenCalled();
  });

  it('crea los usuarios iniciales una sola vez, con la contraseña legible', async () => {
    await expect(service.provisionUsers([admin, manager])).resolves.toEqual({
      created: 1,
      updated: 0,
      unchanged: 1,
    });
    await expect(service.provisionUsers([admin, manager])).resolves.toEqual({
      created: 0,
      updated: 0,
      unchanged: 2,
    });
    expect(users.users.size).toBe(2);
    expect(users.users.get(manager.username)).toMatchObject({
      password: 'Manager123!',
      role: Role.Manager,
    });
  });

  it('actualiza la contraseña o el rol si cambian en la configuración', async () => {
    await expect(
      service.provisionUsers([{ ...admin, password: 'Nueva123!' }]),
    ).resolves.toEqual({ created: 0, updated: 1, unchanged: 0 });
    expect(users.users.get(admin.username)).toMatchObject({
      id: 'id-1',
      password: 'Nueva123!',
    });
  });
});
