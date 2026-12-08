import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { reiniciarPedidos } from '../src/datos/pedidos.js';
import { reiniciarDatos } from '../src/datos/productos.js';
import type { PanelVentas } from '../src/datos/ventas.js';

function encabezadosCooperativa(cooperativaId: number): Record<string, string> {
  return {
    'x-usuario-rol': 'cooperativa',
    'x-cooperativa-id': String(cooperativaId),
  };
}

beforeEach(() => {
  reiniciarDatos();
  reiniciarPedidos();
});

describe('GET /ventas', () => {
  it('agrupa exactamente ventas por producto y por mes (YYYY-MM) para cooperativa 1', async () => {
    const res = await request(app)
      .get('/ventas')
      .set(encabezadosCooperativa(1));

    expect(res.status).toBe(200);
    const panel = res.body as PanelVentas;
    expect(panel).toEqual({
      cooperativaId: 1,
      resumen: {
        totalPedidos: 3,
        totalUnidades: 5,
        montoTotal: 144000,
      },
      porProducto: [
        {
          productoId: 1,
          nombre: 'Poncho de llama',
          unidadesVendidas: 2,
          montoTotal: 90000,
        },
        {
          productoId: 2,
          nombre: 'Bufanda de alpaca',
          unidadesVendidas: 3,
          montoTotal: 54000,
        },
      ],
      porMes: [
        {
          mes: '2026-03',
          cantidadPedidos: 1,
          unidadesVendidas: 1,
          montoTotal: 45000,
        },
        {
          mes: '2026-04',
          cantidadPedidos: 2,
          unidadesVendidas: 4,
          montoTotal: 99000,
        },
      ],
    });
  });

  it('preserva el historial de nombres y montos aunque un producto se edite o elimine en RF2', async () => {
    // Editar precio y nombre del producto 1.
    const editado = await request(app)
      .put('/productos/1')
      .set(encabezadosCooperativa(1))
      .send({ nombre: 'Poncho renombrado', precio: 99999, stock: 5 });
    expect(editado.status).toBe(200);

    // Eliminar producto 2 del catálogo.
    const eliminado = await request(app)
      .delete('/productos/2')
      .set(encabezadosCooperativa(1));
    expect(eliminado.status).toBe(204);

    // El panel de ventas debe conservar los datos históricos de los pedidos.
    const res = await request(app)
      .get('/ventas')
      .set(encabezadosCooperativa(1));

    expect(res.status).toBe(200);
    const panel = res.body as PanelVentas;
    expect(panel.resumen).toEqual({
      totalPedidos: 3,
      totalUnidades: 5,
      montoTotal: 144000,
    });
    expect(panel.porProducto).toEqual([
      {
        productoId: 1,
        nombre: 'Poncho de llama',
        unidadesVendidas: 2,
        montoTotal: 90000,
      },
      {
        productoId: 2,
        nombre: 'Bufanda de alpaca',
        unidadesVendidas: 3,
        montoTotal: 54000,
      },
    ]);
  });

  it('desempata porProducto por nombre ascendente cuando montoTotal coincide y redondea a 2 decimales', async () => {
    const prodZ = await request(app)
      .post('/productos')
      .set(encabezadosCooperativa(4))
      .send({ nombre: 'Zapatilla tejida', precio: 100.1, stock: 10 });
    const prodA = await request(app)
      .post('/productos')
      .set(encabezadosCooperativa(4))
      .send({ nombre: 'Alfombra de telar', precio: 100.1, stock: 10 });

    const pedido = await request(app)
      .post('/pedidos')
      .set('x-usuario-rol', 'comprador')
      .send({
        cooperativaId: 4,
        items: [
          { productoId: (prodZ.body as { id: number }).id, cantidad: 3 },
          { productoId: (prodA.body as { id: number }).id, cantidad: 3 },
        ],
      });
    expect(pedido.status).toBe(201);

    const res = await request(app)
      .get('/ventas')
      .set(encabezadosCooperativa(4));

    expect(res.status).toBe(200);
    const panel = res.body as PanelVentas;
    expect(panel.resumen).toEqual({
      totalPedidos: 1,
      totalUnidades: 6,
      montoTotal: 600.6,
    });
    expect(panel.porProducto.map((p) => p.nombre)).toEqual([
      'Alfombra de telar',
      'Zapatilla tejida',
    ]);
    expect(panel.porProducto.map((p) => p.montoTotal)).toEqual([300.3, 300.3]);
  });

  it('devuelve resumen en ceros y arreglos vacíos para una cooperativa sin pedidos', async () => {
    const res = await request(app)
      .get('/ventas')
      .set(encabezadosCooperativa(4));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      cooperativaId: 4,
      resumen: {
        totalPedidos: 0,
        totalUnidades: 0,
        montoTotal: 0,
      },
      porProducto: [],
      porMes: [],
    });
  });

  it('devuelve 401 sin sesión y 403 con rol comprador', async () => {
    const sinSesion = await request(app).get('/ventas');
    expect(sinSesion.status).toBe(401);
    expect(sinSesion.body).toEqual({ error: 'Autenticación requerida' });

    const comprador = await request(app)
      .get('/ventas')
      .set('x-usuario-rol', 'comprador');
    expect(comprador.status).toBe(403);
    expect(comprador.body).toEqual({ error: 'Permisos insuficientes para este recurso' });
  });
});
