import { pedidosDeCooperativa } from './pedidos.js';

export interface ResumenVentas {
  totalPedidos: number;
  totalUnidades: number;
  montoTotal: number;
}

export interface VentaPorProducto {
  productoId: number;
  nombre: string;
  unidadesVendidas: number;
  montoTotal: number;
}

export interface VentaPorMes {
  mes: string;
  cantidadPedidos: number;
  unidadesVendidas: number;
  montoTotal: number;
}

export interface PanelVentas {
  cooperativaId: number;
  resumen: ResumenVentas;
  porProducto: VentaPorProducto[];
  porMes: VentaPorMes[];
}

function redondearDosDecimales(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula el panel de ventas de una cooperativa a partir del historial de sus pedidos.
 * Usa exclusivamente los nombres y subtotales registrados en cada `ItemPedido`
 * para preservar el historial aunque el catálogo cambie posteriormente.
 */
export async function obtenerPanelVentas(cooperativaId: number): Promise<PanelVentas> {
  const pedidos = await pedidosDeCooperativa(cooperativaId);
  const cronologicos = [...pedidos].sort(
    (a, b) => Date.parse(a.creadoEn) - Date.parse(b.creadoEn) || a.id - b.id,
  );

  let totalUnidades = 0;
  let montoTotalAcumulado = 0;

  const acumPorProducto = new Map<number, VentaPorProducto>();
  const acumPorMes = new Map<string, VentaPorMes>();

  for (const pedido of cronologicos) {
    const mes = pedido.creadoEn.slice(0, 7);
    let unidadesDelPedido = 0;
    let montoDelPedido = 0;

    for (const item of pedido.items) {
      unidadesDelPedido += item.cantidad;
      montoDelPedido += item.subtotal;

      const existente = acumPorProducto.get(item.productoId);
      if (existente) {
        existente.nombre = item.nombre;
        existente.unidadesVendidas += item.cantidad;
        existente.montoTotal += item.subtotal;
      } else {
        acumPorProducto.set(item.productoId, {
          productoId: item.productoId,
          nombre: item.nombre,
          unidadesVendidas: item.cantidad,
          montoTotal: item.subtotal,
        });
      }
    }

    totalUnidades += unidadesDelPedido;
    montoTotalAcumulado += montoDelPedido;

    const mesExistente = acumPorMes.get(mes);
    if (mesExistente) {
      mesExistente.cantidadPedidos += 1;
      mesExistente.unidadesVendidas += unidadesDelPedido;
      mesExistente.montoTotal += montoDelPedido;
    } else {
      acumPorMes.set(mes, {
        mes,
        cantidadPedidos: 1,
        unidadesVendidas: unidadesDelPedido,
        montoTotal: montoDelPedido,
      });
    }
  }

  const porProducto = Array.from(acumPorProducto.values())
    .map((entrada) => ({
      ...entrada,
      montoTotal: redondearDosDecimales(entrada.montoTotal),
    }))
    .sort((a, b) => b.montoTotal - a.montoTotal || a.nombre.localeCompare(b.nombre, 'es'));

  const porMes = Array.from(acumPorMes.values())
    .map((entrada) => ({
      ...entrada,
      montoTotal: redondearDosDecimales(entrada.montoTotal),
    }))
    .sort((a, b) => a.mes.localeCompare(b.mes));

  return {
    cooperativaId,
    resumen: {
      totalPedidos: cronologicos.length,
      totalUnidades,
      montoTotal: redondearDosDecimales(montoTotalAcumulado),
    },
    porProducto,
    porMes,
  };
}
