import { describe, expect, it } from 'vitest';
import {
  campoDeErrorApi,
  cantidadDisponible,
  esMesValido,
  siguienteEstado,
  totalEstimado,
  validarProducto,
} from './reglas';

describe('siguienteEstado (RF4)', () => {
  it('solo avanza recibido → preparado → entregado', () => {
    expect(siguienteEstado('recibido')).toBe('preparado');
    expect(siguienteEstado('preparado')).toBe('entregado');
  });

  it('un pedido entregado no tiene estado siguiente (no se retrocede)', () => {
    expect(siguienteEstado('entregado')).toBeNull();
  });
});

describe('validarProducto (RF2)', () => {
  const valido = { nombre: 'Poncho', precio: '45000', stock: '3', categoria: '' };

  it('acepta un producto válido, recorta el nombre y omite la categoría vacía', () => {
    expect(validarProducto({ ...valido, nombre: '  Poncho  ' })).toEqual({
      valido: true,
      datos: { nombre: 'Poncho', precio: 45000, stock: 3 },
    });
  });

  it('acepta stock 0 (producto sin stock)', () => {
    expect(validarProducto({ ...valido, stock: '0' }).valido).toBe(true);
  });

  it('señala cada campo inválido: nombre vacío, precio ≤ 0 y stock negativo', () => {
    const resultado = validarProducto({ nombre: '   ', precio: '0', stock: '-1', categoria: '' });
    expect(resultado.valido).toBe(false);
    if (!resultado.valido) {
      expect(Object.keys(resultado.errores).sort()).toEqual(['nombre', 'precio', 'stock']);
    }
  });

  it('rechaza stock con decimales', () => {
    const resultado = validarProducto({ ...valido, stock: '1.5' });
    expect(resultado.valido).toBe(false);
  });

  it('rechaza precio vacío en vez de tomarlo como 0', () => {
    const resultado = validarProducto({ ...valido, precio: '' });
    expect(resultado.valido).toBe(false);
  });
});

describe('campoDeErrorApi', () => {
  it('ubica el campo a partir del mensaje 400 de la API', () => {
    expect(campoDeErrorApi('precio inválido')).toBe('precio');
    expect(campoDeErrorApi('stock inválido')).toBe('stock');
    expect(campoDeErrorApi('Cuerpo de solicitud inválido')).toBeNull();
  });
});

describe('carrito (RF3)', () => {
  it('no deja sumar más unidades que el stock', () => {
    expect(cantidadDisponible(5, 3)).toBe(2);
    expect(cantidadDisponible(5, 5)).toBe(0);
    expect(cantidadDisponible(0, 0)).toBe(0);
  });

  it('calcula un total estimado con precio × cantidad', () => {
    expect(
      totalEstimado([
        { productoId: 1, nombre: 'Poncho', precio: 45000, cantidad: 2 },
        { productoId: 2, nombre: 'Bufanda', precio: 18000, cantidad: 1 },
      ]),
    ).toBe(108000);
  });
});

describe('esMesValido (RF5)', () => {
  it('acepta AAAA-MM y rechaza meses imposibles', () => {
    expect(esMesValido('2026-04')).toBe(true);
    expect(esMesValido('2026-13')).toBe(false);
    expect(esMesValido('2026-4')).toBe(false);
    expect(esMesValido('')).toBe(false);
  });
});
