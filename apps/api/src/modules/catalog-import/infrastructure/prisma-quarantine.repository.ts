import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { QuarantineRepository } from '../application/quarantine.repository';
import { QuarantinedRow } from '../domain/quarantine';

@Injectable()
export class PrismaQuarantineRepository implements QuarantineRepository {
  constructor(private readonly prisma: PrismaService) {}

  async replaceAll(rows: QuarantinedRow[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.quarantinedRow.deleteMany(),
      this.prisma.quarantinedRow.createMany({ data: rows }),
    ]);
  }
}
