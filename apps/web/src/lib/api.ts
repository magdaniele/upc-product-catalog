import { apiUrl, jwtSecret, missingConfig } from './config';
import { getSession } from './session';
import type { Category, Product, ProductAudit, ProductInput, SubCategory } from './types';

/**
 * Error de la API normalizado. La API responde
 * { statusCode, error, message: string | string[], path, timestamp, detail? };
 * detail trae el mensaje técnico de los 500 (HU-02 #10). status 0: no hubo respuesta.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: readonly string[];
  readonly detail?: string;

  constructor(status: number, messages: readonly string[], detail?: string) {
    super(messages.join(' '));
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
    this.detail = detail;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  const message = error instanceof Error && error.message ? error.message : 'Ocurrió un error inesperado.';
  return new ApiError(0, [message]);
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'La solicitud no es válida.',
  401: 'Tu sesión no es válida. Inicia sesión de nuevo.',
  403: 'Tu rol no permite realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  409: 'La operación entra en conflicto con los datos existentes.',
};

function errorFromResponse(status: number, body: unknown): ApiError {
  const { message, detail } = (typeof body === 'object' && body !== null ? body : {}) as {
    message?: unknown;
    detail?: unknown;
  };
  const messages = (Array.isArray(message) ? message : [message]).filter(
    (item): item is string => typeof item === 'string' && item.trim() !== '',
  );
  return new ApiError(
    status,
    messages.length > 0
      ? messages
      : [FALLBACK_MESSAGES[status] ?? `Error inesperado de la API (HTTP ${status}).`],
    typeof detail === 'string' ? detail : undefined,
  );
}

let unauthorizedHandler: (() => void) | null = null;

/** Lo registra el layout privado: ante un 401 cierra la sesión y vuelve al login. */
export function onUnauthorized(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: Method;
  query?: Record<string, string>;
  body?: object;
  /** false solo en el login, que todavía no tiene token. */
  authenticated?: boolean;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => '');
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Único punto de salida hacia la API. Todas las peticiones llevan X-Jwt-Secret (§7).
 * El token va en Authorization: Bearer en las consultas (GET) y en el campo token del
 * body al crear, editar y eliminar (§7 y §9, HU-02 #9).
 */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, authenticated = true } = options;
  if (missingConfig.length > 0) {
    throw new ApiError(0, [`Falta configurar ${missingConfig.join(' y ')} en apps/web/.env.local.`]);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Jwt-Secret': jwtSecret,
  };
  let payload: Record<string, unknown> | undefined = body ? { ...body } : undefined;

  if (authenticated) {
    const session = getSession();
    if (!session) {
      unauthorizedHandler?.();
      throw new ApiError(401, [FALLBACK_MESSAGES[401]]);
    }
    if (method === 'GET') {
      headers.Authorization = `Bearer ${session.token}`;
    } else {
      payload = { ...payload, token: session.token };
    }
  }
  if (payload) {
    headers['Content-Type'] = 'application/json';
  }

  const search = query ? `?${new URLSearchParams(query).toString()}` : '';
  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}${search}`, {
      method,
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, [
      `No se pudo conectar con la API (${apiUrl}). Verifica que esté en ejecución.`,
    ]);
  }

  const data = await readBody(response);
  if (!response.ok) {
    if (response.status === 401 && authenticated) {
      unauthorizedHandler?.();
    }
    throw errorFromResponse(response.status, data);
  }
  return data as T;
}

const productPath = (id: string) => `/products/${encodeURIComponent(id)}`;

/** HU-03: GET /auth/login?username=…&password=…, contrato literal (ADR-0006 #1). */
export function login(username: string, password: string): Promise<{ accessToken: string }> {
  return request<{ accessToken: string }>('/auth/login', {
    query: { username, password },
    authenticated: false,
  });
}

export function listProducts(): Promise<Product[]> {
  return request<Product[]>('/products');
}

export function getProduct(id: string): Promise<Product> {
  return request<Product>(productPath(id));
}

export function createProduct(input: ProductInput, audit: ProductAudit): Promise<Product> {
  return request<Product>('/products', { method: 'POST', body: { ...input, ...audit } });
}

/** PUT: reemplaza el producto cuando cambia su UPC o su clasificación. */
export function replaceProduct(id: string, input: ProductInput, audit: ProductAudit): Promise<Product> {
  return request<Product>(productPath(id), { method: 'PUT', body: { ...input, ...audit } });
}

/** PATCH: solo cambió la descripción. La API exige igualmente los tres códigos. */
export function patchProduct(id: string, input: ProductInput, audit: ProductAudit): Promise<Product> {
  return request<Product>(productPath(id), { method: 'PATCH', body: { ...input, ...audit } });
}

/** HU-02 #8: borrado tras la confirmación, con DELETE /products/:id. */
export function deleteProduct(id: string): Promise<Product> {
  return request<Product>(productPath(id), { method: 'DELETE' });
}

export function listCategories(): Promise<Category[]> {
  return request<Category[]>('/categories');
}

export function listSubcategories(categoryCode: string): Promise<SubCategory[]> {
  return request<SubCategory[]>(`/categories/${encodeURIComponent(categoryCode)}/subcategories`);
}

export interface CategoryWithSubcategories extends Category {
  subcategories: SubCategory[];
}

/** Categorías con sus subcategorías para los contadores del panel (no hay endpoint agregado). */
export async function listCategoryTree(): Promise<CategoryWithSubcategories[]> {
  const categories = await listCategories();
  return Promise.all(
    categories.map(async (category) => ({
      ...category,
      subcategories: await listSubcategories(category.code),
    })),
  );
}
