import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { ErrorApi, llamarApi, mensajeDeError } from '../api/cliente';
import { siguienteEstado } from '../negocio/reglas';
import type { EstadoPedido, Pedido } from '../tipos';
import { cerrarSesion } from './sesionSlice';

export type FiltroEstado = EstadoPedido | 'todos';

export interface EstadoPedidos {
  lista: Pedido[];
  filtro: FiltroEstado;
  cargando: boolean;
  error: string | null;
  /** Pedido cuyo cambio de estado está en curso. */
  actualizandoId: number | null;
}

const estadoInicial: EstadoPedidos = {
  lista: [],
  filtro: 'todos',
  cargando: false,
  error: null,
  actualizandoId: null,
};

type Rechazo = { rejectValue: string };

export const cargarPedidos = createAsyncThunk<Pedido[], FiltroEstado, Rechazo>(
  'pedidos/cargar',
  async (filtro, { rejectWithValue }) => {
    const consulta = filtro === 'todos' ? '' : `?estado=${filtro}`;
    try {
      return await llamarApi<Pedido[]>(`/pedidos${consulta}`);
    } catch (error) {
      return rejectWithValue(mensajeDeError(error));
    }
  },
);

/** Avanza un pedido al único estado siguiente permitido. */
export const avanzarPedido = createAsyncThunk<Pedido, Pedido, Rechazo>(
  'pedidos/avanzar',
  async (pedido, { rejectWithValue }) => {
    const estado = siguienteEstado(pedido.estado);
    if (estado === null) {
      return rejectWithValue('Este pedido ya fue entregado.');
    }
    try {
      return await llamarApi<Pedido>(`/pedidos/${pedido.id}/estado`, {
        metodo: 'PATCH',
        cuerpo: { estado },
      });
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 409) {
        return rejectWithValue(
          'El pedido cambió mientras lo mirabas. Actualizá la lista y volvé a intentar.',
        );
      }
      return rejectWithValue(mensajeDeError(error));
    }
  },
);

const pedidosSlice = createSlice({
  name: 'pedidos',
  initialState: estadoInicial,
  reducers: {
    elegirFiltro(estado, accion: PayloadAction<FiltroEstado>) {
      estado.filtro = accion.payload;
    },
  },
  extraReducers: (constructor) => {
    constructor
      .addCase(cargarPedidos.pending, (estado) => {
        estado.cargando = true;
        estado.error = null;
      })
      .addCase(cargarPedidos.fulfilled, (estado, accion) => {
        estado.cargando = false;
        estado.lista = accion.payload;
      })
      .addCase(cargarPedidos.rejected, (estado, accion) => {
        estado.cargando = false;
        estado.error = accion.payload ?? 'No se pudieron cargar los pedidos.';
      })
      .addCase(avanzarPedido.pending, (estado, accion) => {
        estado.actualizandoId = accion.meta.arg.id;
        estado.error = null;
      })
      .addCase(avanzarPedido.fulfilled, (estado, accion) => {
        estado.actualizandoId = null;
        const pedido = accion.payload;
        const coincideFiltro = estado.filtro === 'todos' || estado.filtro === pedido.estado;
        estado.lista = coincideFiltro
          ? estado.lista.map((p) => (p.id === pedido.id ? pedido : p))
          : estado.lista.filter((p) => p.id !== pedido.id);
      })
      .addCase(avanzarPedido.rejected, (estado, accion) => {
        estado.actualizandoId = null;
        estado.error = accion.payload ?? 'No se pudo cambiar el estado.';
      })
      .addCase(cerrarSesion, () => estadoInicial);
  },
});

export const { elegirFiltro } = pedidosSlice.actions;
export const pedidosReducer = pedidosSlice.reducer;
