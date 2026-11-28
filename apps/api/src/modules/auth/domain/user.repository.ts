import { User, UserData } from './user';

/** Puerto de persistencia de usuarios. */
export abstract class UserRepository {
  abstract findByUsername(username: string): Promise<User | null>;

  abstract create(user: UserData): Promise<void>;

  abstract update(id: string, user: UserData): Promise<void>;
}
