import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { llamarApi, mensajeDeError } from '../api/cliente';
import type { PanelVentas } from '../tipos';
import { cerrarSesion } from './sesionSlice';

export interface EstadoVentas {
  panel: PanelVentas | null;
  cargando: boolean;
  error: string | null;
}

const estadoInicial: EstadoVentas = { panel: null, cargando: false, error: null };

export const cargarVentas = createAsyncThunk<PanelVentas, void, { rejectValue: string }>(
  'ventas/cargar',
  async (_, { rejectWithValue }) => {
    try {
      return await llamarApi<PanelVentas>('/ventas');
    } catch (error) {
      return rejectWithValue(mensajeDeError(error));
    }
  },
);

const ventasSlice = createSlice({
  name: 'ventas',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (constructor) => {
    constructor
      .addCase(cargarVentas.pending, (estado) => {
        estado.cargando = true;
        estado.error = null;
      })
      .addCase(cargarVentas.fulfilled, (estado, accion) => {
        estado.cargando = false;
        estado.panel = accion.payload;
      })
      .addCase(cargarVentas.rejected, (estado, accion) => {
        estado.cargando = false;
        estado.panel = null;
        estado.error = accion.payload ?? 'No se pudo cargar el panel de ventas.';
      })
      .addCase(cerrarSesion, () => estadoInicial);
  },
});

export const ventasReducer = ventasSlice.reducer;
