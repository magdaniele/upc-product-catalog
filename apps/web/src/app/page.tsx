import { redirect } from 'next/navigation';

// Solo redirige al catálogo: no hay interfaz que validar para la navegación instantánea.
export const instant = false;

export default function Home() {
  redirect('/products');
}
