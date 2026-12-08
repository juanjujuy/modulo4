import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { vi, type Mock } from 'vitest';
import { configurarCliente } from '../api/cliente';
import { crearStore, type EstadoRaiz } from '../store';
import { crearEstadoInicialSesion } from '../store/sesionSlice';
import type { UsuarioPublico } from '../tipos';

export const COOPERATIVA: UsuarioPublico = {
  id: 1,
  nombre: 'Manos de la Quebrada',
  email: 'coop1@feriaandina.ar',
  rol: 'cooperativa',
  cooperativaId: 1,
};

export const COMPRADOR: UsuarioPublico = {
  id: 3,
  nombre: 'Comprador Demo',
  email: 'comprador@feriaandina.ar',
  rol: 'comprador',
  cooperativaId: null,
};

export function respuestaJson(estado: number, cuerpo?: unknown): Response {
  return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });
}

type Manejador = (url: string, init: RequestInit) => Response;

/** Reemplaza `fetch` y devuelve el mock para inspeccionar las llamadas. */
export function simularFetch(manejador: Manejador): Mock<typeof fetch> {
  const simulado = vi.fn<typeof fetch>(async (entrada, init) =>
    manejador(String(entrada), init ?? {}),
  );
  vi.stubGlobal('fetch', simulado);
  configurarCliente({ urlBase: 'http://api.prueba' });
  return simulado;
}

export function cabecerasDe(init: RequestInit | undefined): Headers {
  return new Headers(init?.headers);
}

export function renderizarConStore(
  elemento: ReactElement,
  usuario: UsuarioPublico | null = null,
  extra: Partial<EstadoRaiz> = {},
) {
  const store = crearStore({
    sesion: { ...crearEstadoInicialSesion(), usuario },
    ...extra,
  });
  return { store, ...render(<Provider store={store}>{elemento}</Provider>) };
}
