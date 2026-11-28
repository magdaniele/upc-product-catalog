// Configuración del CLI de Prisma 7.10: busca prisma7.config.ts antes que prisma.config.ts.
// Prisma 7 no carga .env por sí mismo; dotenv lo hace para los comandos del CLI.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // process.env en lugar de env(): `prisma generate` no falla si la variable no existe.
    url: process.env.DATABASE_URL,
  },
});
