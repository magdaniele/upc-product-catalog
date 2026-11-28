import { CatalogFile, CatalogFormatError } from './catalog-file';
import { CATALOG_COLUMNS, classifyCatalog } from './classify-catalog';

const ADDED = '2026-03-10T15:20:00Z';
const UPDATED = '2026-04-02T18:45:00Z';

/** Fila con los valores del CSV; los campos se pueden sustituir por nombre de columna. */
function fields(values: Partial<Record<string, string>> = {}): string[] {
  const row: Record<string, string> = {
    Id: '1',
    UpcDescription: 'Agua Mineral 1.5L',
    UpcCode: '010433218194',
    CategoryCode: 'BEB',
    SubCategoryCode: 'BEB-AGU',
    DateAdded: ADDED,
    UpdatedDate: UPDATED,
    AddedBy: 'mrivera',
    ModifiedBy: 'mrivera',
    ...values,
  };
  return CATALOG_COLUMNS.map((column) => row[column]);
}

function file(...rows: string[][]): CatalogFile {
  return {
    source: 'productos.csv',
    header: [...CATALOG_COLUMNS],
    rows: rows.map((row, i) => ({
      lineNumber: i + 2,
      raw: row.join(','),
      fields: row,
    })),
  };
}

const reasons = (file: CatalogFile) =>
  classifyCatalog(file).quarantined.map((row) => [
    row.lineNumber,
    row.reasonCode,
  ]);

describe('classifyCatalog', () => {
  it('normaliza la fila y convierte los tipos', () => {
    const result = classifyCatalog(
      file(
        fields({
          Id: '108',
          UpcCode: ' 235116155942 ',
          CategoryCode: 'lac',
          SubCategoryCode: 'lac-yog',
          UpcDescription: '',
        }),
      ),
    );

    expect(result.entries).toEqual([
      {
        lineNumber: 2,
        sourceId: 108,
        upcCode: '235116155942',
        upcDescription: null,
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-YOG',
        dateAdded: new Date(ADDED),
        updatedDate: new Date(UPDATED),
        addedBy: 'mrivera',
        modifiedBy: 'mrivera',
      },
    ]);
    expect(result.normalizedLines).toEqual([2]);
  });

  it('aplica las reglas en orden y guarda la fila original', () => {
    const malformed = [...fields(), 'columna de más'];
    const result = classifyCatalog(
      file(
        malformed,
        fields({ CategoryCode: '', UpcCode: 'abc' }),
        fields({ UpcCode: '4.24E+11' }),
        fields({ DateAdded: '2026-02-30T10:00:00Z' }),
        fields({ UpdatedDate: '15/03/2026 10:00' }),
      ),
    );

    expect(
      result.quarantined.map((row) => [row.lineNumber, row.reasonCode]),
    ).toEqual([
      [2, 'MALFORMED_ROW'],
      [3, 'MISSING_REQUIRED_FIELD'],
      [4, 'INVALID_UPC'],
      [5, 'INVALID_DATE'],
      [6, 'INVALID_DATE'],
    ]);
    expect(result.quarantined[0].rawRow).toBe(malformed.join(','));
    expect(result.entries).toEqual([]);
  });

  it('conserva la primera fila válida de cada UPC, aunque una anterior sea inválida', () => {
    expect(
      reasons(
        file(
          fields({ DateAdded: 'invalida' }),
          fields({ Id: '2' }),
          fields({ Id: '3' }),
        ),
      ),
    ).toEqual([
      [2, 'INVALID_DATE'],
      [4, 'DUPLICATE_UPC'],
    ]);
  });

  it('la primera fila válida fija la categoría de cada subcategoría', () => {
    const result = classifyCatalog(
      file(
        fields({
          UpcCode: '778100434956',
          CategoryCode: 'LAC',
          SubCategoryCode: 'LAC-LEC',
        }),
        fields({
          UpcCode: '166978480180',
          CategoryCode: 'BEB',
          SubCategoryCode: 'LAC-LEC',
        }),
      ),
    );

    expect(result.entries.map((entry) => entry.lineNumber)).toEqual([2]);
    expect(result.quarantined).toMatchObject([
      {
        lineNumber: 3,
        reasonCode: 'SUBCATEGORY_CATEGORY_MISMATCH',
        reason:
          'La subcategoría LAC-LEC pertenece a la categoría LAC (línea 2), no a BEB',
      },
    ]);
  });

  it('admite el mismo Id en varios productos y advierte de fechas incoherentes', () => {
    const result = classifyCatalog(
      file(
        fields({ Id: '50', UpcCode: '779694383828' }),
        fields({
          Id: '50',
          UpcCode: '641395376723',
          DateAdded: UPDATED,
          UpdatedDate: ADDED,
        }),
      ),
    );

    expect(result.entries.map((entry) => entry.sourceId)).toEqual([50, 50]);
    expect(result.warnings.map((warning) => warning.lineNumber)).toEqual([3]);
  });

  it('detiene la carga si faltan columnas en el encabezado', () => {
    expect(() =>
      classifyCatalog({ source: 'x.csv', header: ['Id', 'UpcCode'], rows: [] }),
    ).toThrow(CatalogFormatError);
  });
});
