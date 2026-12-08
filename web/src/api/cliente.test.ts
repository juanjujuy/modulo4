import { describe, expect, it, vi } from 'vitest';
import { cabecerasDe, respuestaJson, simularFetch } from '../test/utilidades';
import { ErrorApi, configurarCliente, llamarApi } from './cliente';

describe('llamarApi', () => {
  it('adjunta rol y cooperativa de la sesión en las cabeceras', async () => {
    const fetchSimulado = simularFetch(() => respuestaJson(200, []));
    configurarCliente({ obtenerSesion: () => ({ rol: 'cooperativa', cooperativaId: 2 }) });

    await llamarApi('/pedidos');

    const [url, init] = fetchSimulado.mock.calls[0] ?? [];
    expect(url).toBe('http://api.prueba/pedidos');
    const cabeceras = cabecerasDe(init);
    expect(cabeceras.get('x-usuario-rol')).toBe('cooperativa');
    expect(cabeceras.get('x-cooperativa-id')).toBe('2');
  });

  it('a un comprador no le envía x-cooperativa-id', async () => {
    const fetchSimulado = simularFetch(() => respuestaJson(200, []));
    configurarCliente({ obtenerSesion: () => ({ rol: 'comprador', cooperativaId: null }) });

    await llamarApi('/productos?coop=1');

    const cabeceras = cabecerasDe(fetchSimulado.mock.calls[0]?.[1]);
    expect(cabeceras.get('x-usuario-rol')).toBe('comprador');
    expect(cabeceras.has('x-cooperativa-id')).toBe(false);
  });

  it('un 401 en una ruta protegida cierra la sesión', async () => {
    simularFetch(() => respuestaJson(401, { error: 'Autenticación requerida' }));
    const alNoAutenticado = vi.fn();
    configurarCliente({ obtenerSesion: () => null, alNoAutenticado });

    await expect(llamarApi('/ventas')).rejects.toMatchObject({ estado: 401 });
    expect(alNoAutenticado).toHaveBeenCalledOnce();
  });

  it('un 401 del login no cierra la sesión: son credenciales inválidas', async () => {
    simularFetch(() => respuestaJson(401, { error: 'Credenciales inválidas' }));
    const alNoAutenticado = vi.fn();
    configurarCliente({ alNoAutenticado });

    await expect(
      llamarApi('/auth/login', { metodo: 'POST', cuerpo: { email: 'a@b.c', clave: 'x' } }),
    ).rejects.toMatchObject({ estado: 401 });
    expect(alNoAutenticado).not.toHaveBeenCalled();
  });

  it('un 403 se informa como falta de permisos', async () => {
    simularFetch(() => respuestaJson(403, { error: 'Permisos insuficientes para este recurso' }));

    const error = await llamarApi('/productos', { metodo: 'POST', cuerpo: {} }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ErrorApi);
    expect((error as ErrorApi).estado).toBe(403);
    expect((error as ErrorApi).message).toBe('No tenés permisos para esta acción.');
  });

  it('un 500 nunca muestra el detalle que mande el servidor', async () => {
    simularFetch(() => respuestaJson(500, { error: 'TypeError: x is undefined at datos.ts:12' }));

    const error = await llamarApi('/ventas').catch((e: unknown) => e);
    expect((error as ErrorApi).message).not.toContain('TypeError');
  });

  it('un 400 muestra el mensaje de validación de la API', async () => {
    simularFetch(() => respuestaJson(400, { error: 'precio inválido' }));

    await expect(llamarApi('/productos', { metodo: 'POST', cuerpo: {} })).rejects.toThrow(
      'precio inválido',
    );
  });

  it('serializa el cuerpo como JSON', async () => {
    const fetchSimulado = simularFetch(() => respuestaJson(201, { id: 9 }));

    await llamarApi('/productos', { metodo: 'POST', cuerpo: { nombre: 'Poncho' } });

    const init = fetchSimulado.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"nombre":"Poncho"}');
    expect(cabecerasDe(init).get('Content-Type')).toBe('application/json');
  });

  it('un 204 resuelve sin intentar leer el cuerpo', async () => {
    simularFetch(() => new Response(null, { status: 204 }));
    await expect(llamarApi<void>('/productos/1', { metodo: 'DELETE' })).resolves.toBeUndefined();
  });

  it('si la API no responde, avisa que no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed'))));
    await expect(llamarApi('/ventas')).rejects.toMatchObject({ estado: 0 });
  });
});
