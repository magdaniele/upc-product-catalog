'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ApiError,
  createProduct,
  listSubcategories,
  patchProduct,
  replaceProduct,
  toApiError,
} from '@/lib/api';
import { formatDateTime, nowIso, useNowIso } from '@/lib/format';
import {
  assignApiMessages,
  auditFor,
  editMethod,
  emptyProductForm,
  formToInput,
  PRODUCT_FIELDS,
  productToForm,
  UPC_LENGTH,
  validateProductForm,
  type FieldErrors,
  type ProductField,
  type ProductFormValues,
} from '@/lib/product-form-model';
import type { Category, Product, SubCategory } from '@/lib/types';
import { useApiResource } from '@/lib/use-api-resource';
import { describedBy, FormField, inputClass, Select } from './form-controls';
import { Alert, Button, ButtonLink, cx, errorTitle } from './ui';

interface ProductFormProps {
  /** Producto a editar; null al crear. */
  original: Product | null;
  categories: readonly Category[];
  /** UPC de los demás productos para avisar de un repetido (HU-02 #5); null si no hay listado. */
  takenUpcs: ReadonlySet<string> | null;
  username: string;
  cancelHref: string;
  onSaved: (product: Product) => void;
}

function failureTitle(error: ApiError): string {
  if (error.status === 404) {
    return 'El producto ya no existe';
  }
  return errorTitle(error);
}

/**
 * Formulario de producto (HU-02 #4 a #7): valida en el Front, elige el verbo (POST al crear;
 * PUT o PATCH al editar, según lo que cambió) y ubica en su campo los errores 400 y 409.
 */
export function ProductForm({ original, categories, takenUpcs, username, cancelHref, onSaved }: ProductFormProps) {
  const [values, setValues] = useState<ProductFormValues>(() =>
    original ? productToForm(original) : emptyProductForm(),
  );
  const [touched, setTouched] = useState<Partial<Record<ProductField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const failureRef = useRef<HTMLDivElement>(null);
  const now = useNowIso();

  // HU-02 #6: la subcategoría se elige entre las de la categoría seleccionada.
  const categoryCode = values.categoryCode;
  const loadSubcategories = useCallback(
    () => (categoryCode ? listSubcategories(categoryCode) : Promise.resolve<SubCategory[]>([])),
    [categoryCode],
  );
  const subcategories = useApiResource(loadSubcategories);
  const subcategoryOptions = subcategories.status === 'success' ? subcategories.data : null;

  useEffect(() => {
    if (failure) {
      failureRef.current?.focus();
    }
  }, [failure]);

  const clientErrors = validateProductForm(values, { takenUpcs, subcategories: subcategoryOptions });
  const input = formToInput(values);
  const method = original ? editMethod(original, input) : 'POST';
  const audit = now ? auditFor(original, username, now) : null;

  function errorFor(field: ProductField): string | undefined {
    return serverErrors[field] ?? (touched[field] || submitted ? clientErrors[field] : undefined);
  }

  function update(field: ProductField, value: string) {
    setValues((current) =>
      field === 'categoryCode'
        ? { ...current, categoryCode: value, subCategoryCode: '' }
        : { ...current, [field]: value },
    );
    const affected: ProductField[] = field === 'categoryCode' ? ['categoryCode', 'subCategoryCode'] : [field];
    setServerErrors((current) => {
      if (!affected.some((name) => current[name])) {
        return current;
      }
      const next = { ...current };
      affected.forEach((name) => delete next[name]);
      return next;
    });
  }

  function touch(field: ProductField) {
    setTouched((current) => (current[field] ? current : { ...current, [field]: true }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }
    setSubmitted(true);
    const invalid = PRODUCT_FIELDS.find((field) => clientErrors[field]);
    if (invalid) {
      document.getElementById(invalid)?.focus();
      return;
    }
    if (!method) {
      return;
    }

    setSaving(true);
    setFailure(null);
    setServerErrors({});
    try {
      const sentAudit = auditFor(original, username, nowIso());
      let saved: Product;
      if (!original) {
        saved = await createProduct(input, sentAudit);
      } else if (method === 'PUT') {
        saved = await replaceProduct(original.id, input, sentAudit);
      } else {
        saved = await patchProduct(original.id, input, sentAudit);
      }
      onSaved(saved);
    } catch (error) {
      const apiError = toApiError(error);
      setSaving(false);
      if (apiError.status === 400 || apiError.status === 409) {
        const { fields, general } = assignApiMessages(apiError.messages);
        setServerErrors(fields);
        setFailure(general.length > 0 ? new ApiError(apiError.status, general, apiError.detail) : null);
        const first = PRODUCT_FIELDS.find((field) => fields[field]);
        if (first) {
          document.getElementById(first)?.focus();
        }
      } else {
        setFailure(apiError);
      }
    }
  }

  const upcError = errorFor('upcCode');
  const descriptionError = errorFor('upcDescription');
  const categoryError = errorFor('categoryCode');
  const subcategoryError =
    errorFor('subCategoryCode') ??
    (subcategories.status === 'error'
      ? `No se pudieron cargar las subcategorías: ${subcategories.error.message}`
      : undefined);

  const upcHint = 'Exactamente 12 dígitos. Se conservan los ceros a la izquierda.';
  const descriptionHint = 'Opcional. Es el nombre con el que se muestra el producto.';
  const subcategoryHint = values.categoryCode
    ? `Solo las subcategorías de ${values.categoryCode}.`
    : 'Depende de la categoría elegida.';
  let subcategoryPlaceholder = 'Selecciona una subcategoría';
  if (!values.categoryCode) {
    subcategoryPlaceholder = 'Primero elige una categoría';
  } else if (subcategories.status === 'loading') {
    subcategoryPlaceholder = 'Cargando subcategorías…';
  } else if (subcategories.status === 'error') {
    subcategoryPlaceholder = 'No disponible';
  }

  const upcLength = values.upcCode.length;

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={saving}
      className="space-y-6 rounded-xl border border-line bg-surface p-5 shadow-panel sm:p-6"
    >
      {failure && (
        <Alert
          ref={failureRef}
          tabIndex={-1}
          tone="error"
          title={failureTitle(failure)}
          detail={failure.detail}
          actions={
            failure.status === 404 && (
              <ButtonLink href="/products" variant="secondary" size="sm">
                Volver al catálogo
              </ButtonLink>
            )
          }
        >
          {failure.messages.join(' ')}
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <FormField
          id="upcCode"
          label="Código UPC"
          required
          error={upcError}
          hint={upcHint}
          aside={
            <span
              aria-hidden="true"
              className={cx(
                'font-mono text-xs tabular-nums',
                upcError ? 'text-danger' : upcLength === UPC_LENGTH ? 'text-success' : 'text-fg-subtle',
              )}
            >
              {upcLength}/{UPC_LENGTH}
            </span>
          }
        >
          <input
            id="upcCode"
            name="upcCode"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            placeholder="000000000000"
            value={values.upcCode}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '');
              update('upcCode', digits);
              if (digits.length >= UPC_LENGTH) {
                touch('upcCode');
              }
            }}
            onBlur={() => touch('upcCode')}
            aria-required="true"
            aria-invalid={upcError ? true : undefined}
            aria-describedby={describedBy('upcCode', upcError, upcHint)}
            className={inputClass(Boolean(upcError), 'font-mono tracking-wider tabular-nums')}
          />
        </FormField>

        <FormField id="upcDescription" label="Descripción" error={descriptionError} hint={descriptionHint}>
          <input
            id="upcDescription"
            name="upcDescription"
            autoComplete="off"
            placeholder="Ej.: Agua mineral 600 ml"
            value={values.upcDescription}
            onChange={(event) => update('upcDescription', event.target.value)}
            onBlur={() => touch('upcDescription')}
            aria-invalid={descriptionError ? true : undefined}
            aria-describedby={describedBy('upcDescription', descriptionError, descriptionHint)}
            className={inputClass(Boolean(descriptionError))}
          />
        </FormField>

        <FormField id="categoryCode" label="Categoría" required error={categoryError}>
          <Select
            id="categoryCode"
            name="categoryCode"
            value={values.categoryCode}
            onChange={(event) => update('categoryCode', event.target.value)}
            onBlur={() => touch('categoryCode')}
            invalid={Boolean(categoryError)}
            aria-required="true"
            aria-invalid={categoryError ? true : undefined}
            aria-describedby={describedBy('categoryCode', categoryError)}
          >
            <option value="" disabled>
              Selecciona una categoría
            </option>
            {categories.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name ? `${item.code} · ${item.name}` : item.code}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          id="subCategoryCode"
          label="Subcategoría"
          required
          error={subcategoryError}
          hint={subcategoryHint}
          aside={
            subcategories.status === 'error' && (
              <button
                type="button"
                onClick={subcategories.reload}
                className="rounded-sm text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
              >
                Reintentar
              </button>
            )
          }
        >
          <Select
            id="subCategoryCode"
            name="subCategoryCode"
            value={values.subCategoryCode}
            onChange={(event) => update('subCategoryCode', event.target.value)}
            onBlur={() => touch('subCategoryCode')}
            disabled={!values.categoryCode || subcategories.status !== 'success'}
            invalid={Boolean(subcategoryError)}
            aria-required="true"
            aria-invalid={subcategoryError ? true : undefined}
            aria-describedby={describedBy('subCategoryCode', subcategoryError, subcategoryHint)}
          >
            <option value="" disabled>
              {subcategoryPlaceholder}
            </option>
            {subcategoryOptions?.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <section aria-labelledby="audit-title" className="rounded-xl bg-canvas p-4 ring-1 ring-line ring-inset">
        <h2 id="audit-title" className="text-sm font-medium text-fg">
          Auditoría
        </h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AuditItem label="Fecha de alta">{audit ? formatDateTime(audit.dateAdded) : '—'}</AuditItem>
          <AuditItem label="Registrado por">{audit?.addedBy ?? original?.addedBy ?? username}</AuditItem>
          <AuditItem label="Fecha de modificación">{audit ? formatDateTime(audit.updatedDate) : '—'}</AuditItem>
          <AuditItem label="Modificado por">{username}</AuditItem>
        </dl>
        <p className="mt-3 text-xs text-fg-subtle">
          Se envían con el producto. La API registra la hora de su servidor y el usuario de la sesión.
        </p>
      </section>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-xs text-fg-subtle sm:mr-auto">
          {original && method === null ? 'No hay cambios por guardar.' : 'Los campos con * son obligatorios.'}
        </p>
        <ButtonLink variant="secondary" href={cancelHref}>
          Cancelar
        </ButtonLink>
        <Button type="submit" loading={saving} disabled={saving || method === null}>
          {saving ? 'Guardando…' : original ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </div>
    </form>
  );
}

function AuditItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-fg-subtle">{label}</dt>
      <dd className="mt-1 text-sm text-fg-strong">{children}</dd>
    </div>
  );
}
