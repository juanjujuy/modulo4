import path from 'node:path';
import {
  type AlmacenJson,
  crearAlmacenJson,
  obtenerDirectorioDatos,
} from './persistenciaJson.js';

export interface Producto {
  id: number;
  cooperativaId: number;
  nombre: string;
  precio: number;
  stock: number;
}

export interface DatosCrearProducto {
  cooperativaId: number;
  nombre: string;
  precio: number;
  stock: number;
}

export interface Cooperativa {
  id: number;
  nombre: string;
}

export interface OpcionesPersistenciaProductos {
  rutaArchivo?: string;
  soloMemoria?: boolean;
}

export const COOPERATIVAS: Cooperativa[] = [
  { id: 1, nombre: 'Tejedoras de Purmamarca' },
  { id: 2, nombre: 'Queseros de Tilcara' },
  { id: 3, nombre: 'Artesanos de Humahuaca' },
  { id: 4, nombre: 'Cooperativa recién creada' },
];

const PRODUCTOS_INICIALES: readonly Producto[] = [
  { id: 1, cooperativaId: 1, nombre: 'Poncho de llama', precio: 45000, stock: 10 },
  { id: 2, cooperativaId: 1, nombre: 'Bufanda de alpaca', precio: 18000, stock: 25 },
  { id: 3, cooperativaId: 2, nombre: 'Queso de cabra', precio: 9500, stock: 40 },
  { id: 4, cooperativaId: 3, nombre: 'Vasija de cerámica', precio: 22000, stock: 15 },
  { id: 5, cooperativaId: 3, nombre: 'Máscara de carnaval', precio: 31000, stock: 8 },
];

export const TAMANO_PAGINA = 20;

function esEntornoPruebas(): boolean {
  return process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
}

function clonarProductosIniciales(): Producto[] {
  return PRODUCTOS_INICIALES.map((producto) => ({ ...producto }));
}

function crearAlmacenProductos(opciones: OpcionesPersistenciaProductos = {}): AlmacenJson<Producto[]> {
  return crearAlmacenJson<Producto[]>({
    rutaArchivo: opciones.rutaArchivo ?? path.join(obtenerDirectorioDatos(), 'productos.json'),
    valorInicial: clonarProductosIniciales,
    soloMemoria: opciones.soloMemoria ?? esEntornoPruebas(),
  });
}

let almacenProductos: AlmacenJson<Producto[]> = crearAlmacenProductos();

export function configurarAlmacenProductos(opciones: OpcionesPersistenciaProductos): void {
  almacenProductos = crearAlmacenProductos(opciones);
}

export function existeCooperativa(id: number): boolean {
  return COOPERATIVAS.some((c) => c.id === id);
}

export async function productosDeCooperativa(
  cooperativaId: number,
  pagina: number,
  precioMax?: number,
): Promise<Producto[]> {
  const productos = await almacenProductos.leer();
  const filtrados = productos.filter(
    (p) => p.cooperativaId === cooperativaId && (precioMax === undefined || p.precio <= precioMax),
  );
  const desde = (pagina - 1) * TAMANO_PAGINA;
  return filtrados.slice(desde, desde + TAMANO_PAGINA);
}

export async function crearProducto(datos: DatosCrearProducto): Promise<Producto> {
  return almacenProductos.actualizar((productos) => {
    const siguienteId = Math.max(0, ...productos.map((p) => p.id)) + 1;
    const nuevo: Producto = {
      id: siguienteId,
      cooperativaId: datos.cooperativaId,
      nombre: datos.nombre,
      precio: datos.precio,
      stock: datos.stock,
    };
    return {
      siguiente: [...productos, nuevo],
      resultado: nuevo,
    };
  });
}

export async function borrarProducto(id: number, cooperativaId: number): Promise<boolean> {
  return almacenProductos.actualizar((productos) => {
    const existePropio = productos.some(
      (p) => p.id === id && p.cooperativaId === cooperativaId,
    );
    if (!existePropio) {
      return {
        siguiente: productos,
        resultado: false,
        persistir: false,
      };
    }
    const restantes = productos.filter((p) => p.id !== id);
    return {
      siguiente: restantes,
      resultado: true,
      persistir: true,
    };
  });
}

export function reiniciarDatos(opciones?: OpcionesPersistenciaProductos): void {
  almacenProductos = crearAlmacenProductos(opciones ?? { soloMemoria: esEntornoPruebas() });
}
