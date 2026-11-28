import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  // El enunciado pide aceptar peticiones de cualquier origen (ADR-0006 #9).
  const origin = app.get(ConfigService).get<string>('CORS_ORIGIN') || '*';
  app.enableCors({
    origin: origin === '*' ? '*' : origin.split(',').map((o) => o.trim()),
  });
  // SIGINT/SIGTERM ejecutan onModuleDestroy (cierre ordenado de Prisma).
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap().catch((error: unknown) => {
  new Logger('Bootstrap').error(
    'La API no pudo iniciarse',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
});
