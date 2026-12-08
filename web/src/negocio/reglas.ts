import type { DatosProducto, EstadoPedido } from '../tipos';

// ---------- Estados del pedido (RF4) ----------

const SIGUIENTE_ESTADO: Readonly<Record<EstadoPedido, EstadoPedido | null>> = {
  recibido: 'preparado',
  preparado: 'entregado',
  entregado: null,
};

/** Única transición permitida: recibido → preparado → entregado. Sin saltos ni retrocesos. */
export function siguienteEstado(estado: EstadoPedido): EstadoPedido | null {
  return SIGUIENTE_ESTADO[estado];
}

export const ETIQUETA_ESTADO: Readonly<Record<EstadoPedido, string>> = {
  recibido: 'Recibido',
  preparado: 'Preparado',
  entregado: 'Entregado',
};

// ---------- Formulario de producto (RF2) ----------

export interface FormularioProducto {
  nombre: string;
  precio: string;
  stock: string;
  categoria: string;
}

export type CampoProducto = keyof FormularioProducto;

export type ErroresProducto = Partial<Record<CampoProducto, string>>;

export type ResultadoValidacionProducto =
  | { valido: true; datos: DatosProducto }
  | { valido: false; errores: ErroresProducto };

/** Misma regla que la API: nombre no vacío, precio > 0, stock entero ≥ 0. */
export function validarProducto(formulario: FormularioProducto): ResultadoValidacionProducto {
  const errores: ErroresProducto = {};
  const nombre = formulario.nombre.trim();
  const precio = Number(formulario.precio);
  const stock = Number(formulario.stock);
  const categoria = formulario.categoria.trim();

  if (nombre === '') {
    errores.nombre = 'Escribí el nombre del producto.';
  }
  if (formulario.precio.trim() === '' || !Number.isFinite(precio) || precio <= 0) {
    errores.precio = 'El precio tiene que ser mayor a 0.';
  }
  if (formulario.stock.trim() === '' || !Number.isInteger(stock) || stock < 0) {
    errores.stock = 'El stock tiene que ser un número entero, 0 o más.';
  }

  if (Object.keys(errores).length > 0) {
    return { valido: false, errores };
  }
  return {
    valido: true,
    datos: { nombre, precio, stock, ...(categoria !== '' ? { categoria } : {}) },
  };
}

/** La API responde `400` con «<campo> inválido»: se ubica el error junto al campo. */
export function campoDeErrorApi(mensaje: string): CampoProducto | null {
  const campo = mensaje.trim().split(/\s+/)[0]?.toLowerCase();
  const campos: readonly CampoProducto[] = ['nombre', 'precio', 'stock', 'categoria'];
  return campos.find((c) => c === campo) ?? null;
}

// ---------- Carrito del comprador (RF3) ----------

export interface ItemCarrito {
  productoId: number;
  nombre: string;
  precio: number;
  cantidad: number;
}

/** Cuánto más se puede sumar al carrito sin superar el stock publicado. */
export function cantidadDisponible(stock: number, enCarrito: number): number {
  return Math.max(0, stock - enCarrito);
}

/** Total de referencia: el total definitivo lo calcula el servidor y no se envía. */
export function totalEstimado(items: readonly ItemCarrito[]): number {
  return items.reduce((suma, item) => suma + item.precio * item.cantidad, 0);
}

// ---------- Panel de ventas (RF5) ----------

const PATRON_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function esMesValido(mes: string): boolean {
  return PATRON_MES.test(mes);
}
