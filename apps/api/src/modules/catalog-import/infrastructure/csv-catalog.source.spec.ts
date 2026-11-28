import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { CATALOG_COLUMNS, classifyCatalog } from '../domain/classify-catalog';
import { CsvCatalogSource } from './csv-catalog.source';

const CSV_PATH = join(__dirname, '../../../../../../data/productos.csv');

describe('CsvCatalogSource con data/productos.csv', () => {
  const source = new CsvCatalogSource({
    get: () => CSV_PATH,
  } as unknown as ConfigService);

  it('lee las 120 filas con su número de línea y su texto original', async () => {
    const file = await source.read();

    expect(file.header).toEqual([...CATALOG_COLUMNS]);
    expect(file.rows).toHaveLength(120);
    expect(file.rows[0].lineNumber).toBe(2);
    const quoted = file.rows.find((row) => row.lineNumber === 72);
    expect(quoted?.fields[1]).toBe('Agua "Premium" Alcalina 600ml');
    expect(quoted?.raw).toBe(
      '110,"Agua ""Premium"" Alcalina 600ml",525534192835,BEB,BEB-AGU,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,acastro,acastro',
    );
  });

  it('clasifica el archivo como documenta ADR-0007', async () => {
    const result = classifyCatalog(await source.read());

    expect(result.entries).toHaveLength(109);
    expect(
      result.quarantined.map((row) => [row.lineNumber, row.reasonCode]),
    ).toEqual([
      [11, 'DUPLICATE_UPC'],
      [17, 'DUPLICATE_UPC'],
      [32, 'INVALID_UPC'],
      [39, 'INVALID_UPC'],
      [45, 'INVALID_UPC'],
      [81, 'SUBCATEGORY_CATEGORY_MISMATCH'],
      [86, 'MISSING_REQUIRED_FIELD'],
      [91, 'MISSING_REQUIRED_FIELD'],
      [101, 'INVALID_DATE'],
      [106, 'INVALID_DATE'],
      [116, 'MALFORMED_ROW'],
    ]);
    expect(result.warnings.map((warning) => warning.lineNumber)).toEqual([111]);
    expect(result.normalizedLines).toEqual([54, 62]);
    expect(new Set(result.entries.map((entry) => entry.categoryCode))).toEqual(
      new Set(['BEB', 'LAC', 'LIM', 'PAN', 'SNK']),
    );
    expect(
      new Set(result.entries.map((entry) => entry.subCategoryCode)).size,
    ).toBe(17);
  });
});
