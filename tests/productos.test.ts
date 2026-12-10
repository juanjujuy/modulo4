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

function encabezadosCooperativa(cooperativaId: number): Record<string, string> {
  return {
    'x-usuario-rol': 'cooperativa',
    'x-cooperativa-id': String(cooperativaId),
  };
}

beforeEach(() => {
  reiniciarDatos();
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
  it('sin sesión: 401 y no crea el producto', async () => {
    const res = await request(app)
      .post('/productos')
      .send({ nombre: 'Dulce de cayote', precio: 6000, stock: 10 });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Autenticación requerida' });

    const lista = await request(app).get('/productos?coop=2');
    expect(lista.body).toHaveLength(1);
  });

  it('con rol comprador: 403 incluso sin x-cooperativa-id', async () => {
    const res = await request(app)
      .post('/productos')
      .set('x-usuario-rol', 'comprador')
      .send({ nombre: 'Dulce de cayote', precio: 6000, stock: 10 });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Permisos insuficientes para este recurso' });
  });

  it('con rol cooperativa y x-cooperativa-id faltante, inválido o inexistente: 401', async () => {
    const casosInvalidos = [undefined, '', '0', '-1', 'abc', '1.5', '99'];
    for (const coopHeader of casosInvalidos) {
      const peticion = request(app)
        .post('/productos')
        .set('x-usuario-rol', 'cooperativa');
      if (coopHeader !== undefined) {
        peticion.set('x-cooperativa-id', coopHeader);
      }
      const res = await peticion.send({ nombre: 'Dulce de cayote', precio: 6000, stock: 10 });
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Autenticación requerida' });
    }
  });

  it('con sesión de cooperativa: crea producto asignando cooperativaId desde la sesión e ignorando req.body.cooperativaId', async () => {
    const res = await request(app)
      .post('/productos')
      .set(encabezadosCooperativa(2))
      .send({ cooperativaId: 1, nombre: 'Dulce de cayote', precio: 6000, stock: 14 });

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
      .set(encabezadosCooperativa(2))
      .send({ nombre: 'Miel de caña', precio: 7500 });

    expect(sinStock.status).toBe(201);
    expect((sinStock.body as Producto).cooperativaId).toBe(2);
    expect((sinStock.body as Producto).stock).toBe(0);
  });

  it('valida datos de entrada y devuelve 400 ante campos inválidos', async () => {
    const payloadsInvalidos = [
      { nombre: '   ', precio: 1000, stock: 1 },
      { nombre: 'A', precio: -50, stock: 1 },
      { nombre: 'A', precio: 0, stock: 1 },
      { nombre: 'A', precio: 1000, stock: -1 },
      { nombre: 'A', precio: 1000, stock: 1.5 },
    ];

    for (const payload of payloadsInvalidos) {
      const res = await request(app)
        .post('/productos')
        .set(encabezadosCooperativa(2))
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  it('no genera colisión de IDs al crear tras borrar un producto', async () => {
    const borrado = await request(app)
      .delete('/productos/1')
      .set(encabezadosCooperativa(1));
    expect(borrado.status).toBe(204);

    const creado = await request(app)
      .post('/productos')
      .set(encabezadosCooperativa(3))
      .send({ nombre: 'Charango artesanal', precio: 85000, stock: 2 });

    expect(creado.status).toBe(201);
    expect((creado.body as Producto).id).toBe(6);

    const coop3 = await request(app).get('/productos?coop=3');
    const ids = (coop3.body as Producto[]).map((p) => p.id);
    expect(ids).toEqual([4, 5, 6]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('PUT /productos/:id', () => {
  it('actualiza un producto propio (200), conserva categoría si se omite y persiste los cambios', async () => {
    const res = await request(app)
      .put('/productos/1')
      .set(encabezadosCooperativa(1))
      .send({ nombre: 'Poncho de llama premium', precio: 52000, stock: 7 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 1,
      cooperativaId: 1,
      nombre: 'Poncho de llama premium',
      precio: 52000,
      stock: 7,
      categoria: 'Textiles',
    });

    const conCategoria = await request(app)
      .put('/productos/1')
      .set(encabezadosCooperativa(1))
      .send({
        nombre: 'Poncho de llama edición limitada',
        precio: 55000,
        stock: 0,
        categoria: 'Indumentaria andina',
      });

    expect(conCategoria.status).toBe(200);
    expect(conCategoria.body).toEqual({
      id: 1,
      cooperativaId: 1,
      nombre: 'Poncho de llama edición limitada',
      precio: 55000,
      stock: 0,
      categoria: 'Indumentaria andina',
    });

    const lista = await request(app).get('/productos?coop=1');
    const actualizado = (lista.body as Producto[]).find((p) => p.id === 1);
    expect(actualizado).toEqual(conCategoria.body);
  });

  it('devuelve 400 ante id inválido o body inválido', async () => {
    const idInvalido = await request(app)
      .put('/productos/abc')
      .set(encabezadosCooperativa(1))
      .send({ nombre: 'Poncho', precio: 45000, stock: 5 });
    expect(idInvalido.status).toBe(400);

    const idCero = await request(app)
      .put('/productos/0')
      .set(encabezadosCooperativa(1))
      .send({ nombre: 'Poncho', precio: 45000, stock: 5 });
    expect(idCero.status).toBe(400);

    const payloadsInvalidos = [
      { nombre: '   ', precio: 45000, stock: 5 },
      { nombre: 'Poncho', precio: 0, stock: 5 },
      { nombre: 'Poncho', precio: -10, stock: 5 },
      { nombre: 'Poncho', precio: 45000 },
      { nombre: 'Poncho', precio: 45000, stock: -1 },
      { nombre: 'Poncho', precio: 45000, stock: 2.5 },
      { nombre: 'Poncho', precio: 45000, stock: 5, categoria: '   ' },
      { nombre: 'Poncho', precio: 45000, stock: 5, categoria: 123 },
    ];

    for (const payload of payloadsInvalidos) {
      const res = await request(app)
        .put('/productos/1')
        .set(encabezadosCooperativa(1))
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  it('devuelve 401 sin sesión y 403 para comprador', async () => {
    const sinSesion = await request(app)
      .put('/productos/1')
      .send({ nombre: 'Poncho', precio: 45000, stock: 5 });
    expect(sinSesion.status).toBe(401);
    expect(sinSesion.body).toEqual({ error: 'Autenticación requerida' });

    const comprador = await request(app)
      .put('/productos/1')
      .set('x-usuario-rol', 'comprador')
      .send({ nombre: 'Poncho', precio: 45000, stock: 5 });
    expect(comprador.status).toBe(403);
    expect(comprador.body).toEqual({ error: 'Permisos insuficientes para este recurso' });
  });

  it('aislamiento por cooperativa: devuelve 404 cuando cooperativa 2 intenta editar producto de cooperativa 1', async () => {
    const res = await request(app)
      .put('/productos/1')
      .set(encabezadosCooperativa(2))
      .send({ nombre: 'Intento cruzado', precio: 1000, stock: 99 });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });

    const listaCoop1 = await request(app).get('/productos?coop=1');
    const original = (listaCoop1.body as Producto[]).find((p) => p.id === 1);
    expect(original?.nombre).toBe('Poncho de llama');
    expect(original?.precio).toBe(45000);
    expect(original?.stock).toBe(10);
  });

  it('devuelve 404 para producto inexistente', async () => {
    const res = await request(app)
      .put('/productos/999')
      .set(encabezadosCooperativa(1))
      .send({ nombre: 'No existe', precio: 1000, stock: 1 });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });
  });
});

describe('DELETE /productos/:id', () => {
  it('sin sesión: 401 y no borra', async () => {
    const res = await request(app).delete('/productos/1');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Autenticación requerida' });
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(2);
  });

  it('con rol comprador: 403 y no borra', async () => {
    const res = await request(app)
      .delete('/productos/1')
      .set('x-usuario-rol', 'comprador');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Permisos insuficientes para este recurso' });
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(2);
  });

  it('aislamiento por cooperativa: cooperativa 2 recibe 404 al intentar borrar producto de cooperativa 1 y el producto sigue intacto', async () => {
    const res = await request(app)
      .delete('/productos/1')
      .set(encabezadosCooperativa(2));

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });

    const listaCoop1 = await request(app).get('/productos?coop=1');
    const productosCoop1 = listaCoop1.body as Producto[];
    expect(productosCoop1).toHaveLength(2);
    expect(productosCoop1.some((p) => p.id === 1 && p.nombre === 'Poncho de llama')).toBe(true);
  });

  it('id inválido: 400', async () => {
    const res = await request(app)
      .delete('/productos/abc')
      .set(encabezadosCooperativa(1));
    expect(res.status).toBe(400);
  });

  it('producto inexistente: 404', async () => {
    const res = await request(app)
      .delete('/productos/999')
      .set(encabezadosCooperativa(1));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });
  });

  it('con sesión de la cooperativa dueña: 204 y el producto ya no está', async () => {
    const res = await request(app)
      .delete('/productos/1')
      .set(encabezadosCooperativa(1));
    expect(res.status).toBe(204);
    const lista = await request(app).get('/productos?coop=1');
    expect(lista.body).toHaveLength(1);
  });
});

describe('manejo global de errores HTTP', () => {
  it('responde 204 con cabeceras CORS ante preflight OPTIONS', async () => {
    const res = await request(app).options('/productos');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-allow-methods']).toBe(
      'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    );
    expect(res.headers['access-control-allow-headers']).toBe(
      'Content-Type, x-usuario-rol, x-cooperativa-id',
    );
  });

  it('responde 400 JSON inválido ante body malformado', async () => {
    const res = await request(app)
      .post('/productos')
      .set(encabezadosCooperativa(1))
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
