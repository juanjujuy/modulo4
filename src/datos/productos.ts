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
  categoria?: string;
}

export interface DatosCrearProducto {
  cooperativaId: number;
  nombre: string;
  precio: number;
  stock: number;
  categoria?: string;
}

export interface DatosActualizarProducto {
  nombre: string;
  precio: number;
  stock: number;
  categoria?: string;
}

export interface ItemSolicitudStock {
  productoId: number;
  cantidad: number;
}

export interface ProductoReservado {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

export type MotivoErrorReservaStock =
  | 'producto_no_encontrado'
  | 'cooperativa_distinta'
  | 'stock_insuficiente';

export type ResultadoReservaStock =
  | { ok: true; items: ProductoReservado[] }
  | { ok: false; motivo: MotivoErrorReservaStock };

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
  { id: 1, cooperativaId: 1, nombre: 'Poncho de llama', precio: 45000, stock: 10, categoria: 'Textiles' },
  { id: 2, cooperativaId: 1, nombre: 'Bufanda de alpaca', precio: 18000, stock: 25, categoria: 'Textiles' },
  { id: 3, cooperativaId: 2, nombre: 'Queso de cabra', precio: 9500, stock: 40, categoria: 'Alimentos' },
  { id: 4, cooperativaId: 3, nombre: 'Vasija de cerámica', precio: 22000, stock: 15, categoria: 'Artesanías' },
  { id: 5, cooperativaId: 3, nombre: 'Máscara de carnaval', precio: 31000, stock: 8, categoria: 'Artesanías' },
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
      ...(datos.categoria !== undefined ? { categoria: datos.categoria } : {}),
    };
    return {
      siguiente: [...productos, nuevo],
      resultado: nuevo,
    };
  });
}

export async function actualizarProducto(
  id: number,
  cooperativaId: number,
  datos: DatosActualizarProducto,
): Promise<Producto | null> {
  return almacenProductos.actualizar((productos) => {
    const indice = productos.findIndex(
      (p) => p.id === id && p.cooperativaId === cooperativaId,
    );
    if (indice === -1) {
      return {
        siguiente: productos,
        resultado: null,
        persistir: false,
      };
    }

    const actual = productos[indice];
    const categoriaFinal = datos.categoria !== undefined ? datos.categoria : actual.categoria;
    const actualizado: Producto = {
      id: actual.id,
      cooperativaId: actual.cooperativaId,
      nombre: datos.nombre,
      precio: datos.precio,
      stock: datos.stock,
      ...(categoriaFinal !== undefined ? { categoria: categoriaFinal } : {}),
    };

    const siguiente = [...productos];
    siguiente[indice] = actualizado;

    return {
      siguiente,
      resultado: actualizado,
      persistir: true,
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

/**
 * Valida existencia, pertenencia a la cooperativa y stock disponible para TODOS los ítems
 * antes de descontar stock. Si algún ítem falla, no realiza ningún descuento parcial.
 */
export async function reservarStockParaPedido(
  cooperativaId: number,
  items: readonly ItemSolicitudStock[],
): Promise<ResultadoReservaStock> {
  return almacenProductos.actualizar<ResultadoReservaStock>((productos) => {
    const porId = new Map<number, Producto>();
    for (const producto of productos) {
      porId.set(producto.id, producto);
    }

    // 1. Verificar existencia de todos los productos.
    for (const item of items) {
      if (!porId.has(item.productoId)) {
        return {
          siguiente: productos,
          resultado: { ok: false, motivo: 'producto_no_encontrado' },
          persistir: false,
        };
      }
    }

    // 2. Verificar pertenencia a la cooperativa del pedido.
    for (const item of items) {
      const producto = porId.get(item.productoId);
      if (producto === undefined || producto.cooperativaId !== cooperativaId) {
        return {
          siguiente: productos,
          resultado: { ok: false, motivo: 'cooperativa_distinta' },
          persistir: false,
        };
      }
    }

    // 3. Verificar stock suficiente para TODOS los ítems antes de descontar ninguno.
    for (const item of items) {
      const producto = porId.get(item.productoId);
      if (producto === undefined || item.cantidad > producto.stock) {
        return {
          siguiente: productos,
          resultado: { ok: false, motivo: 'stock_insuficiente' },
          persistir: false,
        };
      }
    }

    // 4. Descontar stock de todos los ítems en una sola operación atómica.
    const descuentos = new Map<number, number>();
    const reservados: ProductoReservado[] = [];
    for (const item of items) {
      const producto = porId.get(item.productoId);
      if (producto === undefined) {
        return {
          siguiente: productos,
          resultado: { ok: false, motivo: 'producto_no_encontrado' },
          persistir: false,
        };
      }
      descuentos.set(item.productoId, item.cantidad);
      reservados.push({
        productoId: producto.id,
        nombre: producto.nombre,
        cantidad: item.cantidad,
        precioUnitario: producto.precio,
      });
    }

    const siguiente = productos.map((producto) => {
      const cantidad = descuentos.get(producto.id);
      if (cantidad === undefined) {
        return producto;
      }
      return { ...producto, stock: producto.stock - cantidad };
    });

    return {
      siguiente,
      resultado: { ok: true, items: reservados },
      persistir: true,
    };
  });
}

export async function restaurarStock(items: readonly ItemSolicitudStock[]): Promise<void> {
  await almacenProductos.actualizar((productos) => {
    const reposiciones = new Map<number, number>();
    for (const item of items) {
      reposiciones.set(item.productoId, (reposiciones.get(item.productoId) ?? 0) + item.cantidad);
    }
    const siguiente = productos.map((producto) => {
      const cantidad = reposiciones.get(producto.id);
      if (cantidad === undefined) {
        return producto;
      }
      return { ...producto, stock: producto.stock + cantidad };
    });
    return { siguiente, resultado: undefined, persistir: true };
  });
}

export function reiniciarDatos(opciones?: OpcionesPersistenciaProductos): void {
  almacenProductos = crearAlmacenProductos(opciones ?? { soloMemoria: esEntornoPruebas() });
}
