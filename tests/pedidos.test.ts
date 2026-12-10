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

function encabezadosCooperativa(cooperativaId: number): Record<string, string> {
  return {
    'x-usuario-rol': 'cooperativa',
    'x-cooperativa-id': String(cooperativaId),
  };
}

describe('GET /pedidos', () => {
  it('devuelve los pedidos de la cooperativa autenticada ordenados por creadoEn descendente y aislados', async () => {
    const resCoop1 = await request(app)
      .get('/pedidos')
      .set(encabezadosCooperativa(1));

    expect(resCoop1.status).toBe(200);
    const pedidosCoop1 = resCoop1.body as Pedido[];
    expect(pedidosCoop1.map((p) => p.id)).toEqual([3, 2, 1]);
    expect(pedidosCoop1.every((p) => p.cooperativaId === 1)).toBe(true);

    const resCoop2 = await request(app)
      .get('/pedidos')
      .set(encabezadosCooperativa(2));
    expect(resCoop2.status).toBe(200);
    expect(resCoop2.body).toEqual([]);

    // Crear un pedido para cooperativa 2 y verificar aislamiento en ambas direcciones.
    const nuevoCoop2 = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({ cooperativaId: 2, items: [{ productoId: 3, cantidad: 2 }] });
    expect(nuevoCoop2.status).toBe(201);

    const resCoop2Actualizado = await request(app)
      .get('/pedidos')
      .set(encabezadosCooperativa(2));
    expect((resCoop2Actualizado.body as Pedido[]).map((p) => p.id)).toEqual([4]);

    const resCoop1SigueIgual = await request(app)
      .get('/pedidos')
      .set(encabezadosCooperativa(1));
    expect((resCoop1SigueIgual.body as Pedido[]).map((p) => p.id)).toEqual([3, 2, 1]);
  });

  it('filtra por query ?estado=', async () => {
    const recibidos = await request(app)
      .get('/pedidos?estado=recibido')
      .set(encabezadosCooperativa(1));
    expect(recibidos.status).toBe(200);
    expect((recibidos.body as Pedido[]).map((p) => p.id)).toEqual([3]);

    const preparados = await request(app)
      .get('/pedidos?estado=preparado')
      .set(encabezadosCooperativa(1));
    expect(preparados.status).toBe(200);
    expect((preparados.body as Pedido[]).map((p) => p.id)).toEqual([2]);

    const entregados = await request(app)
      .get('/pedidos?estado=entregado')
      .set(encabezadosCooperativa(1));
    expect(entregados.status).toBe(200);
    expect((entregados.body as Pedido[]).map((p) => p.id)).toEqual([1]);
  });

  it('devuelve 400 ante estado inválido o repetido', async () => {
    const casosInvalidos = [
      '/pedidos?estado=cancelado',
      '/pedidos?estado=',
      '/pedidos?estado=recibido&estado=preparado',
    ];

    for (const url of casosInvalidos) {
      const res = await request(app).get(url).set(encabezadosCooperativa(1));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Estado de pedido inválido' });
    }
  });

  it('devuelve 401 sin sesión y 403 con rol comprador', async () => {
    const sinSesion = await request(app).get('/pedidos');
    expect(sinSesion.status).toBe(401);
    expect(sinSesion.body).toEqual({ error: 'Autenticación requerida' });

    const comprador = await request(app)
      .get('/pedidos')
      .set('x-usuario-rol', 'comprador');
    expect(comprador.status).toBe(403);
    expect(comprador.body).toEqual({ error: 'Permisos insuficientes para este recurso' });
  });
});

describe('PATCH /pedidos/:id/estado', () => {
  it('permite transiciones válidas recibido -> preparado -> entregado y actualiza actualizadoEn', async () => {
    const antes = ((await request(app).get('/pedidos').set(encabezadosCooperativa(1))).body as Pedido[])
      .find((p) => p.id === 3);
    expect(antes?.estado).toBe('recibido');

    const aPreparado = await request(app)
      .patch('/pedidos/3/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'preparado' });

    expect(aPreparado.status).toBe(200);
    const pedidoPreparado = aPreparado.body as Pedido;
    expect(pedidoPreparado.estado).toBe('preparado');
    expect(Date.parse(pedidoPreparado.actualizadoEn)).toBeGreaterThan(
      Date.parse(antes?.actualizadoEn ?? ''),
    );

    const aEntregado = await request(app)
      .patch('/pedidos/3/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'entregado' });

    expect(aEntregado.status).toBe(200);
    const pedidoEntregado = aEntregado.body as Pedido;
    expect(pedidoEntregado.estado).toBe('entregado');

    const entregados = await request(app)
      .get('/pedidos?estado=entregado')
      .set(encabezadosCooperativa(1));
    expect((entregados.body as Pedido[]).map((p) => p.id)).toEqual([3, 1]);
  });

  it('rechaza con 409 saltos, retrocesos e intentos sobre pedidos ya entregados sin modificarlos', async () => {
    // Salto: recibido (id 3) -> entregado
    const salto = await request(app)
      .patch('/pedidos/3/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'entregado' });
    expect(salto.status).toBe(409);
    expect(salto.body).toEqual({ error: 'Transición de estado no permitida' });

    // Retroceso: preparado (id 2) -> recibido
    const retroceso = await request(app)
      .patch('/pedidos/2/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'recibido' });
    expect(retroceso.status).toBe(409);
    expect(retroceso.body).toEqual({ error: 'Transición de estado no permitida' });

    // Reintentos sobre pedido ya entregado (id 1)
    for (const estado of ['recibido', 'preparado', 'entregado']) {
      const res = await request(app)
        .patch('/pedidos/1/estado')
        .set(encabezadosCooperativa(1))
        .send({ estado });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: 'Transición de estado no permitida' });
    }

    // Verificar que ningún pedido cambió de estado.
    const lista = (await request(app).get('/pedidos').set(encabezadosCooperativa(1))).body as Pedido[];
    expect(lista.find((p) => p.id === 3)?.estado).toBe('recibido');
    expect(lista.find((p) => p.id === 2)?.estado).toBe('preparado');
    expect(lista.find((p) => p.id === 1)?.estado).toBe('entregado');
  });

  it('devuelve 400 ante id o estado inválido', async () => {
    const idInvalido = await request(app)
      .patch('/pedidos/abc/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'preparado' });
    expect(idInvalido.status).toBe(400);

    const idCero = await request(app)
      .patch('/pedidos/0/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'preparado' });
    expect(idCero.status).toBe(400);

    for (const payload of [{}, { estado: '' }, { estado: 'cancelado' }, { estado: 123 }]) {
      const res = await request(app)
        .patch('/pedidos/3/estado')
        .set(encabezadosCooperativa(1))
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Estado de pedido inválido' });
    }
  });

  it('devuelve 401 sin sesión y 403 con rol comprador', async () => {
    const sinSesion = await request(app)
      .patch('/pedidos/3/estado')
      .send({ estado: 'preparado' });
    expect(sinSesion.status).toBe(401);

    const comprador = await request(app)
      .patch('/pedidos/3/estado')
      .set('x-usuario-rol', 'comprador')
      .send({ estado: 'preparado' });
    expect(comprador.status).toBe(403);
  });

  it('aislamiento por cooperativa: devuelve 404 cuando cooperativa 2 intenta modificar un pedido de cooperativa 1', async () => {
    const cruzado = await request(app)
      .patch('/pedidos/3/estado')
      .set(encabezadosCooperativa(2))
      .send({ estado: 'preparado' });
    expect(cruzado.status).toBe(404);
    expect(cruzado.body).toEqual({ error: 'Pedido no encontrado' });

    const inexistente = await request(app)
      .patch('/pedidos/999/estado')
      .set(encabezadosCooperativa(1))
      .send({ estado: 'preparado' });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body).toEqual({ error: 'Pedido no encontrado' });

    // El pedido 3 de cooperativa 1 permanece sin cambios.
    const listaCoop1 = (await request(app).get('/pedidos').set(encabezadosCooperativa(1))).body as Pedido[];
    expect(listaCoop1.find((p) => p.id === 3)?.estado).toBe('recibido');
  });
});
