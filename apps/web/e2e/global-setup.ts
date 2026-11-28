import { E2eApi } from './support/api-client';
import { credentials, e2eConfig } from './support/env';
import { catalogFingerprint, removeTestProducts } from './support/test-data';

/**
 * Antes de las pruebas: comprueba la API real, borra restos de ejecuciones interrumpidas
 * (solo productos de prueba) y guarda la huella de los datos originales. La función que
 * devuelve se ejecuta al final: vuelve a limpiar y falla si los datos originales cambiaron.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const api = await E2eApi.login(credentials('admin'));
  const leftovers = await removeTestProducts(api);
  const before = await catalogFingerprint(api);
  console.log(
    `[e2e] API ${e2eConfig.apiUrl}: ${before.products} productos, ${before.categories} categorías y ` +
      `${before.subcategories} subcategorías.${leftovers ? ` Restos de pruebas eliminados: ${leftovers}.` : ''}`,
  );

  return async () => {
    const removed = await removeTestProducts(api);
    const after = await catalogFingerprint(api);
    if (after.hash !== before.hash) {
      throw new Error(
        `Los datos originales cambiaron durante las pruebas: ${before.products} → ${after.products} productos ` +
          `(huella ${before.hash.slice(0, 12)} → ${after.hash.slice(0, 12)}).`,
      );
    }
    console.log(
      `[e2e] Datos originales intactos (huella ${after.hash.slice(0, 12)}).` +
        (removed ? ` Limpieza final: ${removed} productos de prueba.` : ''),
    );
  };
}
