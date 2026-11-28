import { ArrowLeftIcon, LockIcon, SearchIcon } from './icons';
import { ButtonLink, EmptyState } from './ui';

/** HU-02 #3: mensaje claro cuando el producto no existe (404). */
export function ProductNotFound({ message }: { message?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface shadow-panel">
      <EmptyState
        icon={<SearchIcon className="size-6" />}
        title="Producto no encontrado"
        description={
          <>
            El producto que buscas no existe o fue eliminado.
            {message && <span className="mt-1 block text-xs text-fg-subtle">{message} (HTTP 404)</span>}
          </>
        }
        action={
          <ButtonLink href="/products" variant="secondary" icon={<ArrowLeftIcon />}>
            Volver al catálogo
          </ButtonLink>
        }
      />
    </div>
  );
}

/** HU-04: el manager no ve las opciones de modificar; si abre la URL directa, se le explica. */
export function AccessDenied() {
  return (
    <div className="rounded-xl border border-line bg-surface shadow-panel">
      <EmptyState
        icon={<LockIcon className="size-6" />}
        title="Acceso restringido"
        description="Tu rol (manager) solo permite consultar productos. Crear, editar y eliminar requiere el rol admin, y la API también lo rechaza con 403."
        action={
          <ButtonLink href="/products" variant="secondary" icon={<ArrowLeftIcon />}>
            Volver al catálogo
          </ButtonLink>
        }
      />
    </div>
  );
}
