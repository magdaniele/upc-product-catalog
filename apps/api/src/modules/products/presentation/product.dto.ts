import { Transform, TransformFnParams } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

function trim({ value }: TransformFnParams): unknown {
  const raw: unknown = value;
  return typeof raw === 'string' ? raw.trim() : raw;
}

/**
 * Lo que el formulario envía al crear o editar (HU-02). Los campos de auditoría y el
 * token no se declaran: el ValidationPipe los descarta y la auditoría la fija el servidor.
 *
 * class-validator evalúa los decoradores de abajo arriba y se detiene en el primer
 * error (stopAtFirstError): por eso la regla de obligatorio va la última.
 */
export class ProductDto {
  @Transform(trim)
  @Matches(/^[0-9]{12}$/, {
    message: 'upcCode debe tener exactamente 12 dígitos',
  })
  @IsString({ message: 'upcCode debe ser texto' })
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  upcCode: string;

  @IsOptional()
  @IsString({ message: 'upcDescription debe ser texto' })
  upcDescription?: string | null;

  @Transform(trim)
  @IsString({ message: 'categoryCode debe ser texto' })
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  categoryCode: string;

  @Transform(trim)
  @IsString({ message: 'subCategoryCode debe ser texto' })
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  subCategoryCode: string;
}
