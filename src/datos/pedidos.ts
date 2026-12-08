import path from 'node:path';
import {
  type AlmacenJson,
  crearAlmacenJson,
  obtenerDirectorioDatos,
} from './persistenciaJson.js';
import {
  type ItemSolicitudStock,
  type MotivoErrorReservaStock,
  reservarStockParaPedido,
  restaurarStock,
} from './productos.js';

export type EstadoPedido = 'recibido' | 'preparado' | 'entregado';

export const ESTADOS_PEDIDO: readonly EstadoPedido[] = ['recibido', 'preparado', 'entregado'];

const TRANSICIONES_PERMITIDAS: Readonly<Record<EstadoPedido, EstadoPedido | null>> = {
  recibido: 'preparado',
  preparado: 'entregado',
  entregado: null,
};

export function esEstadoPedido(valor: unknown): valor is EstadoPedido {
  return valor === 'recibido' || valor === 'preparado' || valor === 'entregado';
}

export interface ItemPedido {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface Pedido {
  id: number;
  cooperativaId: number;
  estado: EstadoPedido;
  items: ItemPedido[];
  total: number;
  creadoEn: string;
  actualizadoEn: string;
}

export interface OpcionesPersistenciaPedidos {
  rutaArchivo?: string;
  soloMemoria?: boolean;
}

export type ResultadoCrearPedido =
  | { ok: true; pedido: Pedido }
  | { ok: false; motivo: MotivoErrorReservaStock };

export type MotivoErrorCambioEstado = 'pedido_no_encontrado' | 'transicion_invalida';

export type ResultadoCambiarEstadoPedido =
  | { ok: true; pedido: Pedido }
  | { ok: false; motivo: MotivoErrorCambioEstado };

const PEDIDOS_INICIALES: readonly Pedido[] = [
  {
    id: 1,
    cooperativaId: 1,
    estado: 'entregado',
    items: [
      {
        productoId: 1,
        nombre: 'Poncho de llama',
        cantidad: 1,
        precioUnitario: 45000,
        subtotal: 45000,
      },
    ],
    total: 45000,
    creadoEn: '2026-03-15T14:30:00.000Z',
    actualizadoEn: '2026-03-18T10:00:00.000Z',
  },
  {
    id: 2,
    cooperativaId: 1,
    estado: 'preparado',
    items: [
      {
        productoId: 2,
        nombre: 'Bufanda de alpaca',
        cantidad: 2,
        precioUnitario: 18000,
        subtotal: 36000,
      },
    ],
    total: 36000,
    creadoEn: '2026-04-05T11:20:00.000Z',
    actualizadoEn: '2026-04-06T09:15:00.000Z',
  },
  {
    id: 3,
    cooperativaId: 1,
    estado: 'recibido',
    items: [
      {
        productoId: 1,
        nombre: 'Poncho de llama',
        cantidad: 1,
        precioUnitario: 45000,
        subtotal: 45000,
      },
      {
        productoId: 2,
        nombre: 'Bufanda de alpaca',
        cantidad: 1,
        precioUnitario: 18000,
        subtotal: 18000,
      },
    ],
    total: 63000,
    creadoEn: '2026-04-12T16:45:00.000Z',
    actualizadoEn: '2026-04-12T16:45:00.000Z',
  },
];

function esEntornoPruebas(): boolean {
  return process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
}

function clonarPedidosIniciales(): Pedido[] {
  return structuredClone(PEDIDOS_INICIALES) as Pedido[];
}

function crearAlmacenPedidos(opciones: OpcionesPersistenciaPedidos = {}): AlmacenJson<Pedido[]> {
  return crearAlmacenJson<Pedido[]>({
    rutaArchivo: opciones.rutaArchivo ?? path.join(obtenerDirectorioDatos(), 'pedidos.json'),
    valorInicial: clonarPedidosIniciales,
    soloMemoria: opciones.soloMemoria ?? esEntornoPruebas(),
  });
}

let almacenPedidos: AlmacenJson<Pedido[]> = crearAlmacenPedidos();

export function configurarAlmacenPedidos(opciones: OpcionesPersistenciaPedidos): void {
  almacenPedidos = crearAlmacenPedidos(opciones);
}

export function reiniciarPedidos(opciones?: OpcionesPersistenciaPedidos): void {
  almacenPedidos = crearAlmacenPedidos(opciones ?? { soloMemoria: esEntornoPruebas() });
}

export async function listarPedidos(): Promise<Pedido[]> {
  return almacenPedidos.leer();
}

export async function pedidosDeCooperativa(
  cooperativaId: number,
  estado?: EstadoPedido,
): Promise<Pedido[]> {
  const pedidos = await almacenPedidos.leer();
  return pedidos
    .filter(
      (p) => p.cooperativaId === cooperativaId && (estado === undefined || p.estado === estado),
    )
    .sort((a, b) => Date.parse(b.creadoEn) - Date.parse(a.creadoEn) || b.id - a.id);
}

export async function crearPedido(
  cooperativaId: number,
  itemsSolicitados: readonly ItemSolicitudStock[],
): Promise<ResultadoCrearPedido> {
  const reserva = await reservarStockParaPedido(cooperativaId, itemsSolicitados);
  if (!reserva.ok) {
    return reserva;
  }

  const itemsPedido: ItemPedido[] = reserva.items.map((item) => ({
    productoId: item.productoId,
    nombre: item.nombre,
    cantidad: item.cantidad,
    precioUnitario: item.precioUnitario,
    subtotal: item.precioUnitario * item.cantidad,
  }));

  const total = itemsPedido.reduce((acum, item) => acum + item.subtotal, 0);
  const ahora = new Date().toISOString();

  try {
    const pedido = await almacenPedidos.actualizar((pedidos) => {
      const siguienteId = Math.max(0, ...pedidos.map((p) => p.id)) + 1;
      const nuevo: Pedido = {
        id: siguienteId,
        cooperativaId,
        estado: 'recibido',
        items: itemsPedido,
        total,
        creadoEn: ahora,
        actualizadoEn: ahora,
      };
      return {
        siguiente: [...pedidos, nuevo],
        resultado: nuevo,
      };
    });

    return { ok: true, pedido };
  } catch (error) {
    await restaurarStock(itemsSolicitados);
    throw error;
  }
}

export async function cambiarEstadoPedido(
  id: number,
  cooperativaId: number,
  nuevoEstado: EstadoPedido,
): Promise<ResultadoCambiarEstadoPedido> {
  return almacenPedidos.actualizar<ResultadoCambiarEstadoPedido>((pedidos) => {
    const indice = pedidos.findIndex((p) => p.id === id && p.cooperativaId === cooperativaId);
    if (indice === -1) {
      return {
        siguiente: pedidos,
        resultado: { ok: false, motivo: 'pedido_no_encontrado' },
        persistir: false,
      };
    }

    const actual = pedidos[indice];
    if (TRANSICIONES_PERMITIDAS[actual.estado] !== nuevoEstado) {
      return {
        siguiente: pedidos,
        resultado: { ok: false, motivo: 'transicion_invalida' },
        persistir: false,
      };
    }

    const actualizado: Pedido = {
      ...actual,
      estado: nuevoEstado,
      actualizadoEn: new Date().toISOString(),
    };
    const siguiente = [...pedidos];
    siguiente[indice] = actualizado;

    return {
      siguiente,
      resultado: { ok: true, pedido: actualizado },
      persistir: true,
    };
  });
}
