'use client';

import { useState } from 'react';
import { deleteProduct, toApiError, type ApiError } from '@/lib/api';
import type { Product } from '@/lib/types';
import { ConfirmDialog } from './confirm-dialog';
import { Alert, errorTitle } from './ui';

export type DeleteOutcome = 'deleted' | 'missing';

interface DeleteProductDialogProps {
  /** Producto a eliminar; null cierra el diálogo. */
  product: Product | null;
  onCancel: () => void;
  /** missing: la API respondió 404, el producto ya no existía (HU-02 #3). */
  onDone: (product: Product, outcome: DeleteOutcome) => void;
}

/** HU-02 #8: se pide confirmación y, al confirmar, se elimina con DELETE /products/:id. */
export function DeleteProductDialog({ product, onCancel, onDone }: DeleteProductDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function confirm() {
    if (!product || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteProduct(product.id);
      onDone(product, 'deleted');
    } catch (caught) {
      const apiError = toApiError(caught);
      if (apiError.status === 404) {
        onDone(product, 'missing');
        return;
      }
      setError(apiError);
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      open={product !== null}
      title="¿Eliminar este producto?"
      confirmLabel="Eliminar"
      busyLabel="Eliminando…"
      busy={busy}
      onConfirm={confirm}
      onCancel={onCancel}
    >
      {product && (
        <>
          <p>
            Se eliminará del catálogo{' '}
            <strong className="font-medium text-slate-900">
              {product.upcDescription ?? 'el producto sin descripción'}
            </strong>{' '}
            con UPC <span className="font-mono text-slate-900">{product.upcCode}</span>. Esta acción no se puede
            deshacer.
          </p>
          {error && (
            <Alert tone="error" title={errorTitle(error)} detail={error.detail}>
              {error.messages.join(' ')}
            </Alert>
          )}
        </>
      )}
    </ConfirmDialog>
  );
}
