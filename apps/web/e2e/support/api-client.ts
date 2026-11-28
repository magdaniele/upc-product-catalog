import { e2eConfig, jwtSecret, type Credentials } from './env';

/** Contratos de la API real (mismos campos que src/lib/types.ts). */
export interface ApiProduct {
  id: string;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export interface ApiCategory {
  code: string;
  name: string | null;
}

export interface ApiSubcategory {
  code: string;
  categoryCode: string;
}

export interface ApiResponse<T = unknown> {
  status: number;
  body: T;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Cliente mínimo de la API real para preparar, verificar y limpiar datos de prueba.
 * Usa el mismo transporte que el Front: X-Jwt-Secret siempre, Bearer en los GET y el
 * campo token del body al escribir.
 */
export class E2eApi {
  readonly token: string;

  private constructor(token: string) {
    this.token = token;
  }

  static async login({ username, password }: Credentials): Promise<E2eApi> {
    const query = new URLSearchParams({ username, password });
    const response = await fetch(`${e2eConfig.apiUrl}/auth/login?${query.toString()}`, {
      headers: { 'X-Jwt-Secret': jwtSecret() },
    }).catch(() => {
      throw new Error(`La API no responde en ${e2eConfig.apiUrl}. ¿Están levantados PostgreSQL y la API?`);
    });
    if (!response.ok) {
      throw new Error(`La API rechazó el login de pruebas de ${username} (HTTP ${response.status}).`);
    }
    const { accessToken } = (await response.json()) as { accessToken: string };
    return new E2eApi(accessToken);
  }

  async request<T = unknown>(method: Method, path: string, body?: object): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = { Accept: 'application/json', 'X-Jwt-Secret': jwtSecret() };
    let payload: string | undefined;
    if (method === 'GET') {
      headers.Authorization = `Bearer ${this.token}`;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify({ ...body, token: this.token });
    }
    const response = await fetch(`${e2eConfig.apiUrl}${path}`, { method, headers, body: payload });
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
  }

  async listProducts(): Promise<ApiProduct[]> {
    return expectStatus(await this.request<ApiProduct[]>('GET', '/products'), 200);
  }

  async getProduct(id: string): Promise<ApiResponse<ApiProduct>> {
    return this.request<ApiProduct>('GET', `/products/${encodeURIComponent(id)}`);
  }

  async findByUpc(upcCode: string): Promise<ApiProduct | undefined> {
    return (await this.listProducts()).find((product) => product.upcCode === upcCode);
  }

  async listCategories(): Promise<ApiCategory[]> {
    return expectStatus(await this.request<ApiCategory[]>('GET', '/categories'), 200);
  }

  async listSubcategories(categoryCode: string): Promise<ApiSubcategory[]> {
    const path = `/categories/${encodeURIComponent(categoryCode)}/subcategories`;
    return expectStatus(await this.request<ApiSubcategory[]>('GET', path), 200);
  }

  async createProduct(input: {
    upcCode: string;
    upcDescription: string;
    categoryCode: string;
    subCategoryCode: string;
  }): Promise<ApiProduct> {
    return expectStatus(await this.request<ApiProduct>('POST', '/products', input), 201);
  }

  /** Borra por id; un 404 significa que ya no existía. */
  async deleteProduct(id: string): Promise<void> {
    const { status } = await this.request('DELETE', `/products/${encodeURIComponent(id)}`);
    if (status !== 200 && status !== 404) {
      throw new Error(`No se pudo borrar el producto de prueba ${id} (HTTP ${status}).`);
    }
  }
}

function expectStatus<T>(response: ApiResponse<T>, expected: number): T {
  if (response.status !== expected) {
    throw new Error(`La API respondió HTTP ${response.status} (se esperaba ${expected}): ${JSON.stringify(response.body)}`);
  }
  return response.body;
}
