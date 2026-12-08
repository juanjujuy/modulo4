import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { CLAVE_ALMACENAMIENTO } from './store/sesionSlice';
import {
  COMPRADOR,
  COOPERATIVA,
  cabecerasDe,
  renderizarConStore,
  respuestaJson,
  simularFetch,
} from './test/utilidades';
import type { PanelVentas, Pedido, Producto } from './tipos';

function irA(ruta: string) {
  act(() => {
    window.location.hash = ruta;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('inicio y navegación', () => {
  it('sin sesión muestra la portada y el acceso para ingresar', () => {
    renderizarConStore(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /ingresar/i }).length).toBeGreaterThan(0);
  });

  it('una pantalla protegida sin sesión muestra el login', () => {
    renderizarConStore(<App />);
    irA('/ventas');
    expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeTruthy();
  });

  it('un comprador no ve las acciones de cooperativa ni puede abrir sus pantallas', () => {
    simularFetch(() => respuestaJson(200, []));
    renderizarConStore(<App />, COMPRADOR);

    const navegacion = screen.getByRole('navigation', { name: 'Secciones' });
    expect(within(navegacion).queryByText('Mis productos')).toBeNull();
    expect(within(navegacion).getByText('Catálogo')).toBeTruthy();

    irA('/productos');
    expect(screen.getByRole('heading', { name: /no es para tu cuenta/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agregar producto' })).toBeNull();
  });
});

describe('login (RF1)', () => {
  it('con credenciales inválidas muestra un error que no revela si el usuario existe', async () => {
    simularFetch(() => respuestaJson(401, { error: 'Credenciales inválidas' }));
    renderizarConStore(<App />);
    irA('/ingresar');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'nadie@feria.ar' } });
    fireEvent.change(screen.getByLabelText('Clave'), { target: { value: 'mal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Email o clave incorrectos.');
  });

  it('con credenciales válidas entra con su rol, guarda la sesión sin la clave y va a su sección', async () => {
    simularFetch((url) =>
      url.endsWith('/auth/login') ? respuestaJson(200, { usuario: COOPERATIVA }) : respuestaJson(200, []),
    );
    renderizarConStore(<App />);
    irA('/ingresar');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: COOPERATIVA.email } });
    fireEvent.change(screen.getByLabelText('Clave'), { target: { value: 'feria2026' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByRole('heading', { name: 'Mis productos' })).toBeTruthy();
    const guardado = window.sessionStorage.getItem(CLAVE_ALMACENAMIENTO) ?? '';
    expect(guardado).toContain(COOPERATIVA.email);
    expect(guardado).not.toContain('feria2026');
  });

  it('si la API responde 401 en una pantalla protegida, se cierra la sesión', async () => {
    simularFetch(() => respuestaJson(401, { error: 'Autenticación requerida' }));
    const { store } = renderizarConStore(<App />, COOPERATIVA);
    irA('/ventas');

    await waitFor(() => expect(store.getState().sesion.usuario).toBeNull());
    expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeTruthy();
  });
});

describe('mis productos (RF2)', () => {
  const productos: Producto[] = [
    { id: 1, cooperativaId: 1, nombre: 'Poncho de llama', precio: 45000, stock: 10 },
    { id: 2, cooperativaId: 1, nombre: 'Bufanda de alpaca', precio: 18000, stock: 0 },
  ];

  it('marca sin stock a los productos con stock 0', async () => {
    simularFetch(() => respuestaJson(200, productos));
    renderizarConStore(<App />, COOPERATIVA);
    irA('/productos');

    const fila = (await screen.findByText('Bufanda de alpaca')).closest('tr');
    expect(fila).not.toBeNull();
    expect(within(fila as HTMLElement).getByText('Sin stock')).toBeTruthy();
  });

  it('al editar el stock la tabla muestra el valor nuevo sin recargar', async () => {
    const fetchSimulado = simularFetch((_url, init) =>
      init.method === 'PUT'
        ? respuestaJson(200, { ...productos[0], stock: 0 })
        : respuestaJson(200, productos),
    );
    renderizarConStore(<App />, COOPERATIVA);
    irA('/productos');

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Poncho de llama' }));
    fireEvent.change(screen.getByLabelText('Stock'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await screen.findByText(/Guardaste los cambios/);
    const fila = screen.getByText('Poncho de llama').closest('tr');
    expect(within(fila as HTMLElement).getByText('Sin stock')).toBeTruthy();

    const llamadaPut = fetchSimulado.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(llamadaPut?.[0]).toBe('http://api.prueba/productos/1');
    expect(cabecerasDe(llamadaPut?.[1]).get('x-cooperativa-id')).toBe('1');
    // Solo una carga inicial de la lista: no se recargó.
    expect(fetchSimulado.mock.calls.filter(([, init]) => init?.method === 'GET')).toHaveLength(1);
  });

  it('no envía un alta inválida y señala los campos', async () => {
    const fetchSimulado = simularFetch(() => respuestaJson(200, []));
    renderizarConStore(<App />, COOPERATIVA);
    irA('/productos');
    await screen.findByText(/Todavía no cargaste productos/);

    fireEvent.change(screen.getByLabelText('Precio (ARS)'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Stock'), { target: { value: '-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar producto' }));

    expect(screen.getByText('Escribí el nombre del producto.')).toBeTruthy();
    expect(screen.getByText('El precio tiene que ser mayor a 0.')).toBeTruthy();
    expect(screen.getByText(/El stock tiene que ser/)).toBeTruthy();
    expect(fetchSimulado.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('al dar de baja un producto deja de aparecer en la tabla', async () => {
    simularFetch((_url, init) =>
      init.method === 'DELETE' ? new Response(null, { status: 204 }) : respuestaJson(200, productos),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderizarConStore(<App />, COOPERATIVA);
    irA('/productos');

    fireEvent.click(await screen.findByRole('button', { name: 'Dar de baja Poncho de llama' }));

    await waitFor(() => expect(screen.queryByText('Poncho de llama')).toBeNull());
    expect(screen.getByText('Bufanda de alpaca')).toBeTruthy();
  });
});

describe('pedidos (RF4)', () => {
  const pedido: Pedido = {
    id: 3,
    cooperativaId: 1,
    estado: 'recibido',
    items: [{ productoId: 1, nombre: 'Poncho', cantidad: 1, precioUnitario: 45000, subtotal: 45000 }],
    total: 45000,
    creadoEn: '2026-04-12T16:45:00.000Z',
    actualizadoEn: '2026-04-12T16:45:00.000Z',
  };

  it('un pedido recibido solo puede pasar a preparado, y uno entregado no tiene acción', async () => {
    const fetchSimulado = simularFetch((_url, init) =>
      init.method === 'PATCH'
        ? respuestaJson(200, { ...pedido, estado: 'preparado' })
        : respuestaJson(200, [pedido, { ...pedido, id: 1, estado: 'entregado' }]),
    );
    renderizarConStore(<App />, COOPERATIVA);
    irA('/pedidos');

    const botones = await screen.findAllByRole('button', { name: /Marcar como/ });
    expect(botones.map((b) => b.textContent)).toEqual(['Marcar como preparado']);

    fireEvent.click(botones[0] as HTMLElement);

    expect(await screen.findByRole('button', { name: 'Marcar como entregado' })).toBeTruthy();
    const patch = fetchSimulado.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(patch?.[0]).toBe('http://api.prueba/pedidos/3/estado');
    expect(patch?.[1]?.body).toBe('{"estado":"preparado"}');
  });

  it('si la API rechaza la transición (409) avisa y deja el estado como estaba', async () => {
    simularFetch((_url, init) =>
      init.method === 'PATCH'
        ? respuestaJson(409, { error: 'Transición de estado no permitida' })
        : respuestaJson(200, [pedido]),
    );
    renderizarConStore(<App />, COOPERATIVA);
    irA('/pedidos');

    fireEvent.click(await screen.findByRole('button', { name: 'Marcar como preparado' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/cambió mientras lo mirabas/);
    expect(screen.getByText('Recibido')).toBeTruthy();
  });
});

describe('ventas (RF5)', () => {
  const panel: PanelVentas = {
    cooperativaId: 1,
    resumen: { totalPedidos: 1, totalUnidades: 1, montoTotal: 45000 },
    porProducto: [{ productoId: 1, nombre: 'Poncho de llama', unidadesVendidas: 1, montoTotal: 45000 }],
    porMes: [{ mes: '2026-03', cantidadPedidos: 1, unidadesVendidas: 1, montoTotal: 45000 }],
  };

  it('muestra las ventas por producto y por mes', async () => {
    simularFetch(() => respuestaJson(200, panel));
    renderizarConStore(<App />, COOPERATIVA);
    irA('/ventas');

    expect(await screen.findByText('Poncho de llama')).toBeTruthy();
    expect(screen.getByText('marzo 2026')).toBeTruthy();
  });

  it('un mes sin ventas se muestra como «sin ventas»', async () => {
    simularFetch(() => respuestaJson(200, panel));
    renderizarConStore(<App />, COOPERATIVA);
    irA('/ventas');
    await screen.findByText('marzo 2026');

    fireEvent.change(screen.getByLabelText('Mes'), { target: { value: '2026-05' } });

    expect(screen.getByText('Sin ventas en mayo 2026.')).toBeTruthy();
    expect(screen.queryByText('marzo 2026')).toBeNull();
  });
});
