'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { login, toApiError, type ApiError } from '@/lib/api';
import { apiUrl, missingConfig } from '@/lib/config';
import { saveSession, sessionFromToken, useStoredSession } from '@/lib/session';
import { describedBy, FormField, inputClass } from './form-controls';
import { EyeIcon, EyeOffIcon } from './icons';
import { Alert, Button, errorTitle } from './ui';

interface Credentials {
  username: string;
  password: string;
}

type CredentialErrors = Partial<Record<keyof Credentials, string>>;

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+$/;

function validate({ username, password }: Credentials): CredentialErrors {
  const errors: CredentialErrors = {};
  if (!username.trim()) {
    errors.username = 'Ingresa tu correo electrónico.';
  } else if (!EMAIL_FORMAT.test(username.trim())) {
    errors.username = 'Ingresa un correo electrónico válido.';
  }
  if (!password) {
    errors.password = 'Ingresa tu contraseña.';
  }
  return errors;
}

/** Destino tras el login: la vista privada que se intentó abrir, nunca una URL externa. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login')
    ? next
    : '/products';
}

/** Una navegación nueva al login parte de un formulario vacío (bfcacheId de Next.js 16). */
export function LoginRoute() {
  const { bfcacheId } = useRouter();
  return <LoginForm key={bfcacheId} />;
}

function LoginForm() {
  const router = useRouter();
  const session = useStoredSession();
  const [values, setValues] = useState<Credentials>({ username: '', password: '' });
  const [errors, setErrors] = useState<CredentialErrors>({});
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const configured = missingConfig.length === 0;

  // Con sesión (recién iniciada o guardada de una visita anterior) se entra al catálogo.
  useEffect(() => {
    if (session) {
      router.replace(nextPath());
    }
  }, [session, router]);

  function change(field: keyof Credentials, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const validation = validate(values);
    setErrors(validation);
    if (validation.username || validation.password) {
      document.getElementById(validation.username ? 'username' : 'password')?.focus();
      return;
    }

    setSubmitting(true);
    setFailure(null);
    try {
      const { accessToken } = await login(values.username.trim(), values.password);
      const session = sessionFromToken(accessToken);
      if (!session) {
        throw new Error('La API devolvió un token sin usuario o rol válidos.');
      }
      setValues((current) => ({ ...current, password: '' }));
      saveSession(session);
    } catch (error) {
      setFailure(toApiError(error));
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      {!configured && (
        <Alert tone="warning" title="Configuración incompleta">
          Define {missingConfig.join(' y ')} en apps/web/.env.local y reinicia el Front.
        </Alert>
      )}
      {failure && (
        <Alert
          tone="error"
          title={failure.status === 401 ? 'No pudimos iniciar sesión' : errorTitle(failure)}
          detail={failure.detail}
        >
          {failure.messages.join(' ')}
        </Alert>
      )}

      <FormField id="username" label="Correo electrónico" error={errors.username}>
        <input
          id="username"
          name="username"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="nombre@dominio.com"
          value={values.username}
          onChange={(event) => change('username', event.target.value)}
          aria-invalid={errors.username ? true : undefined}
          aria-describedby={describedBy('username', errors.username)}
          className={inputClass(Boolean(errors.username))}
        />
      </FormField>

      <FormField id="password" label="Contraseña" error={errors.password}>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={values.password}
            onChange={(event) => change('password', event.target.value)}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={describedBy('password', errors.password)}
            className={inputClass(Boolean(errors.password), 'pr-10')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-400 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            {showPassword ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </FormField>

      <Button type="submit" className="w-full" loading={submitting} disabled={!configured}>
        {submitting ? 'Ingresando…' : 'Ingresar'}
      </Button>

      <p className="text-center text-xs text-slate-500">
        API: <span className="font-mono">{apiUrl || 'sin configurar'}</span>
      </p>
    </form>
  );
}
