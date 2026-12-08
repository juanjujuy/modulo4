import type { RolUsuario } from '../tipos';

/** Datos de sesión que la API espera en las cabeceras `x-usuario-rol` y `x-cooperativa-id`. */
export interface SesionCabeceras {
  rol: RolUsuario;
  cooperativaId: number | null;
}

/** Error de la API ya traducido a un mensaje apto para mostrar al usuario. */
export class ErrorApi extends Error {
  readonly estado: number;

  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
  }
}

interface ConfiguracionCliente {
  urlBase: string;
  obtenerSesion: () => SesionCabeceras | null;
  /** Se invoca ante un `401` de una ruta protegida: la sesión ya no es válida. */
  alNoAutenticado: () => void;
}

const URL_BASE_POR_DEFECTO = 'http://localhost:3000';

let configuracion: ConfiguracionCliente = {
  urlBase: import.meta.env.VITE_API_URL ?? URL_BASE_POR_DEFECTO,
  obtenerSesion: () => null,
  alNoAutenticado: () => undefined,
};

export function configurarCliente(cambios: Partial<ConfiguracionCliente>): void {
  configuracion = { ...configuracion, ...cambios };
}

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface OpcionesLlamada {
  metodo?: MetodoHttp;
  cuerpo?: unknown;
}

const RUTA_LOGIN = '/auth/login';

const MENSAJES_POR_ESTADO: Readonly<Record<number, string>> = {
  400: 'Revisá los datos enviados.',
  401: 'Tu sesión no es válida. Volvé a ingresar.',
  403: 'No tenés permisos para esta acción.',
  404: 'No encontramos lo que buscabas.',
  409: 'La operación entra en conflicto con el estado actual.',
};

const MENSAJE_GENERICO = 'Algo salió mal en el servidor. Probá de nuevo en un momento.';

function construirCabeceras(tieneCuerpo: boolean): Headers {
  const cabeceras = new Headers({ Accept: 'application/json' });
  if (tieneCuerpo) {
    cabeceras.set('Content-Type', 'application/json');
  }
  const sesion = configuracion.obtenerSesion();
  if (sesion !== null) {
    cabeceras.set('x-usuario-rol', sesion.rol);
    if (sesion.cooperativaId !== null) {
      cabeceras.set('x-cooperativa-id', String(sesion.cooperativaId));
    }
  }
  return cabeceras;
}

async function leerMensajeError(respuesta: Response): Promise<string | null> {
  try {
    const cuerpo: unknown = await respuesta.json();
    if (typeof cuerpo === 'object' && cuerpo !== null && 'error' in cuerpo) {
      const { error } = cuerpo as { error: unknown };
      return typeof error === 'string' && error.trim() !== '' ? error : null;
    }
  } catch {
    // Cuerpo vacío o no JSON: se usa el mensaje por estado.
  }
  return null;
}

/**
 * Única forma de llamar a la API desde el frontend.
 * - Adjunta las cabeceras de la sesión actual.
 * - `401` en una ruta protegida cierra la sesión (`alNoAutenticado`).
 * - `403` se informa con un mensaje propio, sin depender del texto del servidor.
 * - `500` nunca muestra detalles internos.
 */
export async function llamarApi<T>(ruta: string, opciones: OpcionesLlamada = {}): Promise<T> {
  const { metodo = 'GET', cuerpo } = opciones;
  const tieneCuerpo = cuerpo !== undefined;

  let respuesta: Response;
  try {
    respuesta = await fetch(`${configuracion.urlBase}${ruta}`, {
      method: metodo,
      headers: construirCabeceras(tieneCuerpo),
      body: tieneCuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con la API. Verificá que esté levantada.');
  }

  if (respuesta.ok) {
    if (respuesta.status === 204) {
      return undefined as T;
    }
    return (await respuesta.json()) as T;
  }

  if (respuesta.status === 401 && ruta !== RUTA_LOGIN) {
    configuracion.alNoAutenticado();
    throw new ErrorApi(401, MENSAJES_POR_ESTADO[401] ?? MENSAJE_GENERICO);
  }

  if (respuesta.status === 403) {
    throw new ErrorApi(403, MENSAJES_POR_ESTADO[403] ?? MENSAJE_GENERICO);
  }

  if (respuesta.status >= 500) {
    throw new ErrorApi(respuesta.status, MENSAJE_GENERICO);
  }

  const mensajeServidor = await leerMensajeError(respuesta);
  throw new ErrorApi(
    respuesta.status,
    mensajeServidor ?? MENSAJES_POR_ESTADO[respuesta.status] ?? MENSAJE_GENERICO,
  );
}

export function mensajeDeError(error: unknown): string {
  return error instanceof ErrorApi ? error.message : MENSAJE_GENERICO;
}
