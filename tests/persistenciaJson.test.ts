import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { escribirJsonAtomico, leerJson } from '../src/datos/persistenciaJson.js';
import {
  configurarAlmacenProductos,
  crearProducto,
  productosDeCooperativa,
  reiniciarDatos,
} from '../src/datos/productos.js';

const directoriosTemporales: string[] = [];

async function crearDirectorioTemporal(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'feria-andina-json-'));
  directoriosTemporales.push(dir);
  return dir;
}

afterEach(async () => {
  reiniciarDatos();
  while (directoriosTemporales.length > 0) {
    const dir = directoriosTemporales.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('persistenciaJson', () => {
  it('devuelve valor inicial si el archivo no existe y escribe atómicamente sin dejar .tmp', async () => {
    const dir = await crearDirectorioTemporal();
    const ruta = path.join(dir, 'subcarpeta', 'datos.json');

    const inicial = await leerJson<{ items: number[] }>(ruta, { items: [1, 2] });
    expect(inicial).toEqual({ items: [1, 2] });

    await escribirJsonAtomico(ruta, { items: [1, 2, 3] });

    const leido = await leerJson<{ items: number[] }>(ruta, { items: [] });
    expect(leido).toEqual({ items: [1, 2, 3] });

    const archivos = await readdir(path.dirname(ruta));
    expect(archivos).toEqual(['datos.json']);
  });

  it('encola escrituras concurrentes secuencialmente sin corrupción', async () => {
    const dir = await crearDirectorioTemporal();
    const ruta = path.join(dir, 'cola.json');

    const escrituras = Array.from({ length: 15 }, (_, indice) =>
      escribirJsonAtomico(ruta, { secuencia: indice + 1 }),
    );
    await Promise.all(escrituras);

    const resultado = await leerJson<{ secuencia: number }>(ruta, { secuencia: 0 });
    expect(resultado).toEqual({ secuencia: 15 });

    const archivos = await readdir(dir);
    expect(archivos).toEqual(['cola.json']);
  });

  it('persiste productos en disco y sobrevive a un reinicio del almacén', async () => {
    const dir = await crearDirectorioTemporal();
    const rutaProductos = path.join(dir, 'productos.json');

    configurarAlmacenProductos({ rutaArchivo: rutaProductos, soloMemoria: false });

    const creaciones = await Promise.all([
      crearProducto({ cooperativaId: 4, nombre: 'Sal de Salinas', precio: 3500, stock: 30 }),
      crearProducto({ cooperativaId: 4, nombre: 'Quinoa real', precio: 4200, stock: 18 }),
      crearProducto({ cooperativaId: 4, nombre: 'Maíz morado', precio: 2900, stock: 25 }),
    ]);

    expect(creaciones.map((p) => p.id)).toEqual([6, 7, 8]);

    // Simula un reinicio de proceso creando una nueva instancia del almacén sobre el mismo archivo.
    configurarAlmacenProductos({ rutaArchivo: rutaProductos, soloMemoria: false });

    const persistidos = await productosDeCooperativa(4, 1);
    expect(persistidos.map((p) => p.nombre)).toEqual([
      'Sal de Salinas',
      'Quinoa real',
      'Maíz morado',
    ]);
  });
});
