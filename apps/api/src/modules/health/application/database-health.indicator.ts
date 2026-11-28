/** Puerto técnico: comprueba si la base de datos responde (HU-E2). */
export abstract class DatabaseHealthIndicator {
  /** true si la base de datos responde a tiempo. Nunca lanza: un fallo es false. */
  abstract isUp(): Promise<boolean>;
}
