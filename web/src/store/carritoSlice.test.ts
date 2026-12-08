import { describe, expect, it } from 'vitest';
import { COMPRADOR, respuestaJson, simularFetch } from '../test/utilidades';
import type { Pedido, Producto } from '../tipos';
import { crearStore } from './index';
import {
  agregarAlCarrito,
  confirmarPedido,
  elegirCooperativa,
  MENSAJE_SIN_STOCK,
} from './carritoSlice';
import { cargarProductos } from './productosSlice';
import { crearEstadoInicialSesion } from './sesionSlice';

const PONCHO: Producto = { id: 1, cooperativaId: 1, nombre: 'Poncho', precio: 45000, stock: 2 };
const BUFANDA: Producto = { id: 2, cooperativaId: 1, nombre: 'Bufanda', precio: 18000, stock: 5 };

function storeComprador() {
  return crearStore({ sesion: { ...crearEstadoInicialSesion(), usuario: COMPRADOR } });
}

async function storeConCatalogo() {
  simularFetch(() => respuestaJson(200, [PONCHO, BUFANDA]));
  const store = storeComprador();
  store.dispatch(elegirCooperativa(1));
  await store.dispatch(cargarProductos(1));
  return store;
}

describe('carrito', () => {
  it('no permite agregar más unidades que el stock publicado', () => {
    const store = storeComprador();
    store.dispatch(elegirCooperativa(1));
    store.dispatch(agregarAlCarrito(PONCHO));
    store.dispatch(agregarAlCarrito(PONCHO));
    store.dispatch(agregarAlCarrito(PONCHO));

    expect(store.getState().carrito.items[0]?.cantidad).toBe(2);
  });

  it('cambiar de cooperativa vacía el carrito', () => {
    const store = storeComprador();
    store.dispatch(elegirCooperativa(1));
    store.dispatch(agregarAlCarrito(PONCHO));
    store.dispatch(elegirCooperativa(2));

    expect(store.getState().carrito.items).toEqual([]);
  });

  it('confirma el pedido sin enviar el total y descuenta el stock del catálogo', async () => {
    const store = await storeConCatalogo();
    store.dispatch(agregarAlCarrito(PONCHO));
    store.dispatch(agregarAlCarrito(BUFANDA));

    const pedido: Pedido = {
      id: 7,
      cooperativaId: 1,
      estado: 'recibido',
      items: [
        { productoId: 1, nombre: 'Poncho', cantidad: 1, precioUnitario: 45000, subtotal: 45000 },
        { productoId: 2, nombre: 'Bufanda', cantidad: 1, precioUnitario: 18000, subtotal: 18000 },
      ],
      total: 63000,
      creadoEn: '2026-12-08T10:00:00.000Z',
      actualizadoEn: '2026-12-08T10:00:00.000Z',
    };
    const fetchSimulado = simularFetch(() => respuestaJson(201, pedido));

    await store.dispatch(confirmarPedido());

    const cuerpo: unknown = JSON.parse(String(fetchSimulado.mock.calls[0]?.[1]?.body));
    expect(cuerpo).toEqual({
      cooperativaId: 1,
      items: [
        { productoId: 1, cantidad: 1 },
        { productoId: 2, cantidad: 1 },
      ],
    });
    expect(cuerpo).not.toHaveProperty('total');

    const estado = store.getState();
    expect(estado.carrito.items).toEqual([]);
    expect(estado.carrito.ultimoPedido?.total).toBe(63000);
    expect(estado.productos.lista.map((p) => p.stock)).toEqual([1, 4]);
  });

  it('ante un 409 de stock no descuenta nada y conserva el carrito para corregirlo', async () => {
    const store = await storeConCatalogo();
    store.dispatch(agregarAlCarrito(PONCHO));
    simularFetch(() => respuestaJson(409, { error: 'Stock insuficiente' }));

    await store.dispatch(confirmarPedido());

    const estado = store.getState();
    expect(estado.carrito.error).toBe(MENSAJE_SIN_STOCK);
    expect(estado.carrito.items).toHaveLength(1);
    expect(estado.productos.lista.map((p) => p.stock)).toEqual([2, 5]);
  });

  it('no envía un pedido vacío', async () => {
    const fetchSimulado = simularFetch(() => respuestaJson(201, {}));
    const store = storeComprador();
    store.dispatch(elegirCooperativa(1));

    await store.dispatch(confirmarPedido());

    expect(fetchSimulado).not.toHaveBeenCalled();
    expect(store.getState().carrito.error).toMatch(/al menos un producto/);
  });
});
