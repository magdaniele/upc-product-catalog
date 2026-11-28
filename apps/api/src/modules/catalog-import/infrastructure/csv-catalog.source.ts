import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Info, parse } from 'csv-parse/sync';
import { CatalogSource } from '../application/catalog.source';
import {
  CatalogFile,
  CatalogFormatError,
  RawCatalogRow,
} from '../domain/catalog-file';

/** Ruta por defecto, relativa a apps/api, que es donde pnpm ejecuta los scripts. */
const DEFAULT_CSV_PATH = '../../data/productos.csv';

interface ParsedRecord {
  record: string[];
  raw: string;
  info: Pick<Info, 'lines'>;
}

/** Lee el CSV con csv-parse (RFC 4180): admite comas y comillas escapadas. */
@Injectable()
export class CsvCatalogSource implements CatalogSource {
  constructor(private readonly config: ConfigService) {}

  async read(): Promise<CatalogFile> {
    const path = resolve(
      this.config.get<string>('CATALOG_CSV_PATH') || DEFAULT_CSV_PATH,
    );
    // relax_column_count: una fila con columnas de más o de menos no detiene la
    // lectura; la clasificación la manda a cuarentena con su texto original.
    const records = parse(await readFile(path, 'utf8'), {
      bom: true,
      raw: true,
      info: true,
      relax_column_count: true,
      skip_empty_lines: true,
    }) as unknown as ParsedRecord[];

    const [header, ...rows] = records;
    if (!header) {
      throw new CatalogFormatError(`El CSV está vacío: ${path}`);
    }
    return {
      source: path,
      header: header.record.map((name) => name.trim()),
      rows: rows.map(toRawRow),
    };
  }
}

function toRawRow({ record, raw, info }: ParsedRecord): RawCatalogRow {
  const text = raw.replace(/\r?\n$/, '');
  // info.lines es la última línea de la fila; si tiene saltos entre comillas, empieza antes.
  const innerLineBreaks = text.split(/\r\n|\r|\n/).length - 1;
  return {
    lineNumber: info.lines - innerLineBreaks,
    raw: text,
    fields: record,
  };
}
