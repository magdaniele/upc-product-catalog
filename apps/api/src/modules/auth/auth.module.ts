import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthService } from './application/auth.service';
import { PasswordPolicy } from './application/password.policy';
import { TokenService } from './application/token.service';
import { UserRepository } from './domain/user.repository';
import { JwtTokenService } from './infrastructure/jwt-token.service';
import { PlainTextPasswordPolicy } from './infrastructure/plain-text-password.policy';
import { PrismaUserRepository } from './infrastructure/prisma-user.repository';
import { AuthController } from './presentation/auth.controller';
import { JwtAuthGuard } from './presentation/jwt-auth.guard';
import { JwtSecretPolicy } from './presentation/jwt-secret.policy';
import { RolesGuard } from './presentation/roles.guard';
import { TokenExtractor } from './presentation/token-extractor';

@Module({
  // Sin secreto fijo: cada firma y verificación usa el de X-Jwt-Secret (ADR-0006).
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenExtractor,
    JwtSecretPolicy,
    { provide: UserRepository, useClass: PrismaUserRepository },
    { provide: PasswordPolicy, useClass: PlainTextPasswordPolicy },
    { provide: TokenService, useClass: JwtTokenService },
    // Todo endpoint exige token salvo @Public(); los que declaran @Roles(), además, el rol.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
