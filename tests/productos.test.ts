import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import {
  configurarAlmacenProductos,
  crearProducto,
  type Producto,
  reiniciarDatos,
  TAMANO_PAGINA,
} from '../src/datos/productos.js';

const TOKEN_PRUEBA = 'token-de-prueba';

beforeEach(() => {
  reiniciarDatos();
  process.env.TOKEN_ADMIN = TOKEN_PRUEBA;
});

describe('GET /productos', () => {
  it('devuelve los productos de la cooperativa con stock entero no negativo', async () => {
    const res = await request(app).get('/productos?coop=1');
    expect(res.status).toBe(200);
    const productos = res.body as Producto[];
    expect(productos.map((p) => p.nombre)).toEqual(['Poncho de llama', 'Bufanda de alpaca']);
    for (const producto of productos) {
      expect(Number.isInteger(producto.stock)).toBe(true);
      expect(producto.stock).toBeGreaterThanOrEqual(0);
    }
  });

  it('lista vacía: 200 con []', async () => {
    const res = await request(app).get('/productos?coop=4');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('cooperativa inválida o repetida: 400', async () => {
    expect((await request(app).get('/productos?coop=abc')).status).toBe(400);
    expect((await request(app).get('/productos?coop=0')).status).toBe(400);
    expect((await request(app).get('/productos?coop=1&coop=2')).status).toBe(400);
  });

  it('sin cooperativa: 400', async () => {
    const res = await request(app).get('/productos');
    expect(res.status).toBe(400);
  });

  it('página inválida: 400', async () => {
    expect((await request(app).get('/productos?coop=1&pagina=0')).status).toBe(400);
    expect((await request(app).get('/productos?coop=1&pagina=abc')).status).toBe(400);
    expect((await request(app).get('/productos?coop=1&pagina=1&pagina=2')).status).toBe(400);
  });

  it('cooperativa inexistente: 404', async () => {
    const res = await request(app).get('/productos?coop=99');
    expect(res.status).toBe(404);
  });
});

describe('filtro por precio', () => {
  it('filtra realmente por precio máximo', async () => {
    const res = await request(app).get('/productos?coop=1&precioMax=20000');
    expect(res.status).toBe(200);
    const productos = res.body as Producto[];
    expect(productos.map((p) => p.nombre)).toEqual(['Bufanda de alpaca']);
    expect(productos.every((p) => p.precio <= 20000)).toBe(true);
  });

  it('rechaza precioMax inválido, no positivo, vacío o repetido con 400', async () => {
    const casosInvalidos = [
      '/productos?coop=1&precioMax=abc',
      '/productos?coop=1&precioMax=0',
      '/productos?coop=1&precioMax=-100',
      '/productos?coop=1&precioMax=',
      '/productos?coop=1&precioMax=10000&precioMax=20000',
    ];

    for (const url of casosInvalidos) {
      const res = await request(app).get(url);
      expect(res.status, `URL esperada con 400: ${url}`).toBe(400);
    }
  });

  it('aplica precioMax antes de paginar', async () => {
    for (let i = 1; i <= TAMANO_PAGINA; i += 1) {
      await crearProducto({
        cooperativaId: 4,
        nombre: `Producto caro ${i}`,
        precio: 50000,
        stock: 5,
      });
    }
    await crearProducto({ cooperativaId: 4, nombre: 'Mate económico', precio: 5000, stock: 12 });
    await crearProducto({ cooperativaId: 4, nombre: 'Yerba orgánica', precio: 8000, stock: 20 });

    const res = await request(app).get('/productos?coop=4&pagina=1&precioMax=10000');
    expect(res.status).toBe(200);
    const productos = res.body as Producto[];
    expect(productos.map((p) => p.nombre)).toEqual(['Mate económico', 'Yerba orgánica']);
  });
});

describe('POST /productos', () => {
  it('sin token: 401 y no crea el producto', async () => {
    const res = await request(app)
      .post('/productos')
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000, stock: 10 });
    expect(res.status).toBe(401);

    const lista = await request(app).get('/productos?coop=2');
    expect(lista.body).toHaveLength(1);
  });

  it('sin TOKEN_ADMIN configurado: 401 (fail-closed)', async () => {
    delete process.env.TOKEN_ADMIN;
    const res = await request(app)
      .post('/productos')
      .set('x-token-admin', TOKEN_PRUEBA)
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000 });
    expect(res.status).toBe(401);
  });

  it('con token: crea un producto con stock especificado o 0 por defecto', async () => {
    const res = await request(app)
      .post('/productos')
      .set('x-token-admin', TOKEN_PRUEBA)
      .send({ cooperativaId: 2, nombre: 'Dulce de cayote', precio: 6000, stock: 14 });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: 6,
      cooperativaId: 2,
      nombre: 'Dulce de cayote',
      precio: 6000,
      stock: 14,
    });

    const sinStock = await request(app)
      .post('/productos')
      .set('x-token-admin', TOKEN_PRUEBA)
      .send({ cooperativaId: 2, nombre: 'Miel de caña', precio: 7500 });

    expect(sinStock.status).toBe(201);
    expect((sinStock.body as Producto).stock).toBe(0);
  });

  it('valida datos de entrada y devuelve 400 ante campos inválidos', async () => {
    const payloadsInvalidos = [
      { cooperativaId: 0, nombre: 'A', precio: 1000, stock: 1 },
      { cooperativaId: 2, nombre: '   ', precio: 1000, stock: 1 },
      { cooperativaId: 2, nombre: 'A', precio: -50, stock: 1 },
      { cooperativaId: 2, nombre: 'A', precio: 1000, stock: -1 },
      { cooperativaId: 2, nombre: 'A', precio: 1000, stock: 1.5 },
    ];

    for (const payload of payloadsInvalidos) {
      const res = await request(app)
        .post('/productos')
        .set('x-token-admin', TOKEN_PRUEBA)
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  it('cooperativa inexistente: 404', async () => {
    const res = await request(app)
      .post('/productos')
      .set('x-token-admin', TOKEN_PRUEBA)
      .send({ cooperativaId: 99, nombre: 'Tejido', precio: 12000, stock: 3 });
    expect(res.status).toBe(404);
  });

  it('no genera colisión de IDs al crear tras borrar un producto', async () => {
    const borrado = await request(app)
      .delete('/productos/1')
      .set('x-token-admin', TOKEN_PRUEBA);
    expect(borrado.status).toBe(204);

    const creado = await request(app)
      .post('/productos')
      .set('x-token-admin', TOKEN_PRUEBA)
      .send({ cooperativaId: 3, nombre: 'Charango artesanal', precio: 85000, stock: 2 });

    expect(creado.status).toBe(201);
    expect((creado.body as Producto).id).toBe(6);

    const coop3 = await request(app).get('/productos?coop=3');
    const ids = (coop3.body as Producto[]).map((p) => p.id);
    expect(ids).toEqual([4, 5, 6]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('DELETE /productos/:id', () => {
  it('sin token: 401 y no borra', async () => {
    const res = await request(app).delete('/productos/1');
    expect(res.status).toBe(401);
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(2);
  });

  it('id inválido: 400', async () => {
    const res = await request(app)
      .delete('/productos/abc')
      .set('x-token-admin', TOKEN_PRUEBA);
    expect(res.status).toBe(400);
  });

  it('producto inexistente: 404', async () => {
    const res = await request(app)
      .delete('/productos/999')
      .set('x-token-admin', TOKEN_PRUEBA);
    expect(res.status).toBe(404);
  });

  it('con token: 204 y el producto ya no está', async () => {
    const res = await request(app)
      .delete('/productos/1')
      .set('x-token-admin', TOKEN_PRUEBA);
    expect(res.status).toBe(204);
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(1);
  });
});

describe('manejo global de errores HTTP', () => {
  it('responde 400 JSON inválido ante body malformado', async () => {
    const res = await request(app)
      .post('/productos')
      .set('x-token-admin', TOKEN_PRUEBA)
      .set('Content-Type', 'application/json')
      .send('{ "nombre": "incompleto"');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'JSON inválido' });
  });

  it('responde 404 JSON ante rutas inexistentes', async () => {
    const res = await request(app).get('/ruta-que-no-existe');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Ruta no encontrada' });
  });

  it('responde 500 genérico sin exponer stack ni mensaje interno', async () => {
    const dirTemporal = await mkdtemp(path.join(os.tmpdir(), 'feria-andina-500-'));
    const archivoCorrupto = path.join(dirTemporal, 'productos.json');
    await writeFile(archivoCorrupto, 'contenido-json-corrupto', 'utf-8');
    configurarAlmacenProductos({ rutaArchivo: archivoCorrupto, soloMemoria: false });

    const espiaError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const res = await request(app).get('/productos?coop=1');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Error interno del servidor' });
      expect(res.body).not.toHaveProperty('stack');
      expect(espiaError).toHaveBeenCalled();
    } finally {
      espiaError.mockRestore();
      reiniciarDatos();
      await rm(dirTemporal, { recursive: true, force: true });
    }
  });
});
