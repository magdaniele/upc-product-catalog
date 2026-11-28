import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { isRole } from '../../../shared/domain/role';
import { User, UserData } from '../domain/user';
import { UserRepository } from '../domain/user.repository';

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUsername(username: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { username } });
    if (!record) {
      return null;
    }
    if (!isRole(record.role)) {
      throw new Error(`Rol desconocido en la base de datos: ${record.role}`);
    }
    return { ...record, role: record.role };
  }

  async create(user: UserData): Promise<void> {
    await this.prisma.user.create({ data: user });
  }

  async update(id: string, user: UserData): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: user });
  }
}
