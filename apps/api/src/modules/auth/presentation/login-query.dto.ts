import { IsNotEmpty, IsString } from 'class-validator';

/** GET /auth/login?username=@username&password=@password (HU-03). */
export class LoginQueryDto {
  @IsString({ message: 'username es obligatorio' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  username: string;

  @IsString({ message: 'password es obligatorio' })
  @IsNotEmpty({ message: 'password es obligatorio' })
  password: string;
}
