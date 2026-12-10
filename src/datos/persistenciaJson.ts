import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const colasEscritura = new Map<string, Promise<void>>();

function esErrorNoEncontrado(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as NodeJS.ErrnoException).code === 'ENOENT'
  );
}

function encolarOperacion<R>(rutaArchivo: string, tarea: () => Promise<R>): Promise<R> {
  const rutaAbsoluta = path.resolve(rutaArchivo);
  const anterior = colasEscritura.get(rutaAbsoluta) ?? Promise.resolve();
  const ejecucion = anterior.then(tarea);
  const enlaceCola = ejecucion.then(
    () => undefined,
    () => undefined,
  );
  colasEscritura.set(rutaAbsoluta, enlaceCola);

  return ejecucion.finally(() => {
    if (colasEscritura.get(rutaAbsoluta) === enlaceCola) {
      colasEscritura.delete(rutaAbsoluta);
    }
  });
}

async function escribirArchivoAtomicoSinCola<T>(rutaAbsoluta: string, datos: T): Promise<void> {
  const directorio = path.dirname(rutaAbsoluta);
  await mkdir(directorio, { recursive: true });

  const nombreTemporal = `.${path.basename(rutaAbsoluta)}.${process.pid}.${randomUUID()}.tmp`;
  const rutaTemporal = path.join(directorio, nombreTemporal);
  const contenido = `${JSON.stringify(datos, null, 2)}\n`;

  try {
    await writeFile(rutaTemporal, contenido, 'utf-8');
    await rename(rutaTemporal, rutaAbsoluta);
  } catch (error) {
    await unlink(rutaTemporal).catch(() => undefined);
    throw error;
  }
}

async function leerArchivoSinCola<T>(rutaAbsoluta: string, valorPorDefecto: () => T): Promise<T> {
  try {
    const contenido = await readFile(rutaAbsoluta, 'utf-8');
    return JSON.parse(contenido) as T;
  } catch (error) {
    if (esErrorNoEncontrado(error)) {
      return structuredClone(valorPorDefecto());
    }
    throw error;
  }
}

/**
 * Devuelve el directorio por defecto donde se almacenan los archivos JSON locales.
 */
export function obtenerDirectorioDatos(): string {
  return path.resolve(process.env.DATA_DIR ?? path.join(process.cwd(), 'data'));
}

/**
 * Lee un archivo JSON esperando a que finalicen escrituras en curso sobre esa ruta.
 * Si el archivo no existe, devuelve una copia de `valorInicial`.
 */
export async function leerJson<T>(rutaArchivo: string, valorInicial: T): Promise<T> {
  const rutaAbsoluta = path.resolve(rutaArchivo);
  const pendiente = colasEscritura.get(rutaAbsoluta);
  if (pendiente) {
    await pendiente;
  }
  return leerArchivoSinCola(rutaAbsoluta, () => valorInicial);
}

/**
 * Escribe un archivo JSON de forma atómica (`.tmp` en el mismo directorio + `fs.rename`),
 * serializando escrituras concurrentes sobre la misma ruta en una cola en memoria.
 */
export function escribirJsonAtomico<T>(rutaArchivo: string, datos: T): Promise<void> {
  const rutaAbsoluta = path.resolve(rutaArchivo);
  const copia = structuredClone(datos);
  return encolarOperacion(rutaAbsoluta, () => escribirArchivoAtomicoSinCola(rutaAbsoluta, copia));
}

export interface OpcionesAlmacenJson<T> {
  rutaArchivo: string;
  valorInicial: () => T;
  soloMemoria?: boolean;
}

export interface ResultadoActualizacion<T, R> {
  siguiente: T;
  resultado: R;
  persistir?: boolean;
}

/**
 * Almacén genérico respaldado por un archivo JSON atómico, con soporte para modo solo memoria en tests.
 */
export class AlmacenJson<T> {
  private readonly rutaAbsoluta: string;
  private readonly valorInicial: () => T;
  private readonly soloMemoria: boolean;
  private cache: T | undefined;
  private cargado = false;

  constructor(opciones: OpcionesAlmacenJson<T>) {
    this.rutaAbsoluta = path.resolve(opciones.rutaArchivo);
    this.valorInicial = opciones.valorInicial;
    this.soloMemoria = opciones.soloMemoria ?? false;
  }

  private async asegurarCargadoSinCola(): Promise<T> {
    if (!this.cargado || this.cache === undefined) {
      if (this.soloMemoria) {
        this.cache = structuredClone(this.valorInicial());
      } else {
        this.cache = await leerArchivoSinCola(this.rutaAbsoluta, this.valorInicial);
      }
      this.cargado = true;
    }
    return this.cache;
  }

  async leer(): Promise<T> {
    if (this.soloMemoria) {
      const actual = await this.asegurarCargadoSinCola();
      return structuredClone(actual);
    }
    const pendiente = colasEscritura.get(this.rutaAbsoluta);
    if (pendiente) {
      await pendiente;
    }
    const actual = await this.asegurarCargadoSinCola();
    return structuredClone(actual);
  }

  async escribir(datos: T): Promise<void> {
    const copia = structuredClone(datos);
    if (this.soloMemoria) {
      this.cache = copia;
      this.cargado = true;
      return;
    }
    await encolarOperacion(this.rutaAbsoluta, async () => {
      await escribirArchivoAtomicoSinCola(this.rutaAbsoluta, copia);
      this.cache = copia;
      this.cargado = true;
    });
  }

  async actualizar<R>(mutador: (actual: T) => ResultadoActualizacion<T, R>): Promise<R> {
    if (this.soloMemoria) {
      const actual = await this.asegurarCargadoSinCola();
      const { siguiente, resultado, persistir = true } = mutador(structuredClone(actual));
      if (persistir) {
        this.cache = structuredClone(siguiente);
        this.cargado = true;
      }
      return resultado;
    }
    return encolarOperacion(this.rutaAbsoluta, async () => {
      const actual = await this.asegurarCargadoSinCola();
      const { siguiente, resultado, persistir = true } = mutador(structuredClone(actual));
      if (persistir) {
        const copiaSiguiente = structuredClone(siguiente);
        await escribirArchivoAtomicoSinCola(this.rutaAbsoluta, copiaSiguiente);
        this.cache = copiaSiguiente;
        this.cargado = true;
      }
      return resultado;
    });
  }

  reiniciar(): void {
    this.cache = undefined;
    this.cargado = false;
  }
}

export function crearAlmacenJson<T>(opciones: OpcionesAlmacenJson<T>): AlmacenJson<T> {
  return new AlmacenJson<T>(opciones);
}
