import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { listarPedidos, type Pedido, reiniciarPedidos } from '../src/datos/pedidos.js';
import { type Producto, reiniciarDatos } from '../src/datos/productos.js';

beforeEach(() => {
  reiniciarDatos();
  reiniciarPedidos();
});

describe('datos semilla de pedidos', () => {
  it('precarga pedidos realistas de cooperativa 1 en recibido, preparado y entregado en dos meses distintos', async () => {
    const pedidos = await listarPedidos();
    expect(pedidos).toHaveLength(3);
    expect(pedidos.every((p) => p.cooperativaId === 1)).toBe(true);
    expect(new Set(pedidos.map((p) => p.estado))).toEqual(
      new Set(['recibido', 'preparado', 'entregado']),
    );
    const meses = new Set(pedidos.map((p) => p.creadoEn.slice(0, 7)));
    expect(meses.size).toBeGreaterThanOrEqual(2);
  });
});

describe('POST /pedidos', () => {
  it('crea un pedido (201) en estado recibido, calcula total en servidor y descuenta stock real', async () => {
    const res = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 2 },
          { productoId: 2, cantidad: 3 },
        ],
      });

    expect(res.status).toBe(201);
    const pedido = res.body as Pedido;
    expect(pedido.id).toBe(4);
    expect(pedido.cooperativaId).toBe(1);
    expect(pedido.estado).toBe('recibido');
    expect(pedido.items).toEqual([
      {
        productoId: 1,
        nombre: 'Poncho de llama',
        cantidad: 2,
        precioUnitario: 45000,
        subtotal: 90000,
      },
      {
        productoId: 2,
        nombre: 'Bufanda de alpaca',
        cantidad: 3,
        precioUnitario: 18000,
        subtotal: 54000,
      },
    ]);
    expect(pedido.total).toBe(144000);
    expect(Date.parse(pedido.creadoEn)).not.toBeNaN();
    expect(Date.parse(pedido.actualizadoEn)).not.toBeNaN();
    expect(pedido.creadoEn).toBe(pedido.actualizadoEn);

    // Verifica que el stock se descontó realmente en GET /productos.
    const resProductos = await request(app).get('/productos?coop=1');
    const productos = resProductos.body as Producto[];
    expect(productos.find((p) => p.id === 1)?.stock).toBe(8);
    expect(productos.find((p) => p.id === 2)?.stock).toBe(22);

    // Verifica que el pedido quedó persistido en el almacén.
    const todos = await listarPedidos();
    expect(todos.some((p) => p.id === 4 && p.total === 144000)).toBe(true);
  });

  it('devuelve 401 sin sesión', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [{ productoId: 1, cantidad: 1 }],
      });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Autenticación requerida' });
  });

  it('devuelve 403 si intenta pedir con rol cooperativa', async () => {
    const res = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'cooperativa')
      .set('x-cooperativa-id', '1')
      .send({
        cooperativaId: 1,
        items: [{ productoId: 1, cantidad: 1 }],
      });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Permisos insuficientes para este recurso' });
  });

  it('devuelve 400 ante items vacíos, cantidad inválida, duplicados o producto de otra cooperativa', async () => {
    const payloadsInvalidos = [
      { cooperativaId: 0, items: [{ productoId: 1, cantidad: 1 }] },
      { cooperativaId: 1, items: [] },
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 0 }] },
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: -2 }] },
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1.5 }] },
      { cooperativaId: 1, items: [{ productoId: 0, cantidad: 1 }] },
      {
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 1, cantidad: 2 },
        ],
      },
    ];

    for (const payload of payloadsInvalidos) {
      const res = await request(app)
        .post('/pedidos')
        .set('x-usuario-rol', 'comprador')
        .send(payload);
      expect(res.status).toBe(400);
    }

    // Producto 3 pertenece a cooperativa 2, no a cooperativa 1.
    const otraCoop = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 3, cantidad: 1 },
        ],
      });

    expect(otraCoop.status).toBe(400);
    expect(otraCoop.body).toEqual({
      error: 'Todos los productos deben pertenecer a la cooperativa del pedido',
    });

    // Verifica que tampoco se descontó stock del ítem 1.
    const productosCoop1 = (await request(app).get('/productos?coop=1')).body as Producto[];
    expect(productosCoop1.find((p) => p.id === 1)?.stock).toBe(10);
  });

  it('devuelve 404 si la cooperativa o algún producto no existe', async () => {
    const coopInexistente = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({
        cooperativaId: 99,
        items: [{ productoId: 1, cantidad: 1 }],
      });
    expect(coopInexistente.status).toBe(404);
    expect(coopInexistente.body).toEqual({ error: 'Cooperativa no encontrada' });

    const prodInexistente = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 999, cantidad: 1 },
        ],
      });
    expect(prodInexistente.status).toBe(404);
    expect(prodInexistente.body).toEqual({ error: 'Producto no encontrado' });

    const productosCoop1 = (await request(app).get('/productos?coop=1')).body as Producto[];
    expect(productosCoop1.find((p) => p.id === 1)?.stock).toBe(10);
  });

  it('devuelve 409 ante stock insuficiente sin descuento parcial en ítems anteriores del mismo pedido', async () => {
    const pedidosAntes = await listarPedidos();

    // Ítem 1 (producto 1) tiene stock 10 y se piden 3 (suficiente).
    // Ítem 2 (producto 2) tiene stock 25 y se piden 26 (insuficiente).
    const res = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 3 },
          { productoId: 2, cantidad: 26 },
        ],
      });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Stock insuficiente para el producto solicitado' });

    // Confirmar explícitamente que el stock de AMBOS productos quedó intacto.
    const resProductos = await request(app).get('/productos?coop=1');
    const productos = resProductos.body as Producto[];
    expect(productos.find((p) => p.id === 1)?.stock).toBe(10);
    expect(productos.find((p) => p.id === 2)?.stock).toBe(25);

    // Confirmar que no se registró ningún pedido.
    const pedidosDespues = await listarPedidos();
    expect(pedidosDespues).toHaveLength(pedidosAntes.length);
  });
});
