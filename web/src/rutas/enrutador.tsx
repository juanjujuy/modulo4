import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';

// Ruteo por hash (#/ruta): alcanza para el MVP y evita sumar una dependencia de ruteo.

export type Ruta = '/' | '/ingresar' | '/productos' | '/catalogo' | '/pedidos' | '/ventas';

const RUTAS: readonly Ruta[] = ['/', '/ingresar', '/productos', '/catalogo', '/pedidos', '/ventas'];

function esRuta(valor: string): valor is Ruta {
  return (RUTAS as readonly string[]).includes(valor);
}

export function leerRuta(): Ruta {
  const valor = window.location.hash.replace(/^#/, '') || '/';
  return esRuta(valor) ? valor : '/';
}

function suscribir(aviso: () => void): () => void {
  window.addEventListener('hashchange', aviso);
  return () => window.removeEventListener('hashchange', aviso);
}

export function useRuta(): Ruta {
  return useSyncExternalStore(suscribir, leerRuta, () => '/');
}

export function navegar(ruta: Ruta): void {
  window.location.hash = ruta;
}

interface PropsEnlace {
  a: Ruta;
  children: ReactNode;
  className?: string;
}

export function Enlace({ a, children, className }: PropsEnlace) {
  const actual = useRuta();
  const alHacerClic = (evento: MouseEvent<HTMLAnchorElement>) => {
    evento.preventDefault();
    navegar(a);
  };
  return (
    <a
      href={`#${a}`}
      onClick={alHacerClic}
      className={className}
      aria-current={actual === a ? 'page' : undefined}
    >
      {children}
    </a>
  );
}
