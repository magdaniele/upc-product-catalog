import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../../shared/presentation/auth.decorators';
import { AuthService } from '../application/auth.service';
import { JwtSecretPolicy } from './jwt-secret.policy';
import { LoginQueryDto } from './login-query.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly secrets: JwtSecretPolicy,
  ) {}

  /** Login literal del enunciado: GET con credenciales en la URL (ADR-0006 #1). */
  @Public()
  @Get('login')
  login(
    @Query() query: LoginQueryDto,
    @Req() request: Request,
  ): Promise<{ accessToken: string }> {
    const secret = this.secrets.resolve(request);
    if (!secret) {
      throw new BadRequestException('Falta el header X-Jwt-Secret');
    }
    return this.auth.login(query.username, query.password, secret);
  }
}
