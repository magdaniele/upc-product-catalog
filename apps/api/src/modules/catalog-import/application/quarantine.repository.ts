import { QuarantinedRow } from '../domain/quarantine';

/** Puerto de persistencia de la cuarentena, la única tabla de catalog-import. */
export abstract class QuarantineRepository {
  /** Sustituye, en una transacción, la cuarentena anterior por la de esta ejecución. */
  abstract replaceAll(rows: QuarantinedRow[]): Promise<void>;
}
