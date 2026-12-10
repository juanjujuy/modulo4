import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { ErrorApi, llamarApi, mensajeDeError } from '../api/cliente';
import type { ItemCarrito } from '../negocio/reglas';
import type { DatosCrearPedido, Pedido, Producto } from '../tipos';
import { descontarStock } from './productosSlice';
import { cerrarSesion } from './sesionSlice';

export interface EstadoCarrito {
  /** Un pedido es de una sola cooperativa: cambiarla vacía el carrito. */
  cooperativaId: number | null;
  items: ItemCarrito[];
  enviando: boolean;
  error: string | null;
  ultimoPedido: Pedido | null;
}

const estadoInicial: EstadoCarrito = {
  cooperativaId: null,
  items: [],
  enviando: false,
  error: null,
  ultimoPedido: null,
};

export const MENSAJE_SIN_STOCK =
  'No hay stock suficiente para alguno de los productos. No se descontó nada: ajustá las cantidades y volvé a confirmar.';

export const confirmarPedido = createAsyncThunk<
  Pedido,
  void,
  { state: { carrito: EstadoCarrito }; rejectValue: string }
>('carrito/confirmar', async (_, { getState, dispatch, rejectWithValue }) => {
  const { cooperativaId, items } = getState().carrito;
  if (cooperativaId === null || items.length === 0) {
    return rejectWithValue('Agregá al menos un producto antes de confirmar.');
  }
  // El total no se envía: lo calcula el servidor.
  const cuerpo: DatosCrearPedido = {
    cooperativaId,
    items: items.map(({ productoId, cantidad }) => ({ productoId, cantidad })),
  };
  try {
    const pedido = await llamarApi<Pedido>('/pedidos', { metodo: 'POST', cuerpo });
    dispatch(descontarStock(pedido.items));
    return pedido;
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 409) {
      return rejectWithValue(MENSAJE_SIN_STOCK);
    }
    return rejectWithValue(mensajeDeError(error));
  }
});

const carritoSlice = createSlice({
  name: 'carrito',
  initialState: estadoInicial,
  reducers: {
    elegirCooperativa(estado, accion: PayloadAction<number>) {
      if (estado.cooperativaId !== accion.payload) {
        estado.cooperativaId = accion.payload;
        estado.items = [];
        estado.error = null;
      }
    },
    /** Suma una unidad sin superar el stock publicado. */
    agregarAlCarrito(estado, accion: PayloadAction<Producto>) {
      const producto = accion.payload;
      const existente = estado.items.find((i) => i.productoId === producto.id);
      const enCarrito = existente?.cantidad ?? 0;
      if (enCarrito >= producto.stock) {
        return;
      }
      if (existente) {
        existente.cantidad += 1;
      } else {
        estado.items.push({
          productoId: producto.id,
          nombre: producto.nombre,
          precio: producto.precio,
          cantidad: 1,
        });
      }
      estado.ultimoPedido = null;
      estado.error = null;
    },
    cambiarCantidad(
      estado,
      accion: PayloadAction<{ productoId: number; cantidad: number; stock: number }>,
    ) {
      const { productoId, cantidad, stock } = accion.payload;
      const item = estado.items.find((i) => i.productoId === productoId);
      if (!item || !Number.isInteger(cantidad)) {
        return;
      }
      if (cantidad <= 0) {
        estado.items = estado.items.filter((i) => i.productoId !== productoId);
      } else {
        item.cantidad = Math.min(cantidad, stock);
      }
      estado.error = null;
    },
    quitarDelCarrito(estado, accion: PayloadAction<number>) {
      estado.items = estado.items.filter((i) => i.productoId !== accion.payload);
    },
  },
  extraReducers: (constructor) => {
    constructor
      .addCase(confirmarPedido.pending, (estado) => {
        estado.enviando = true;
        estado.error = null;
      })
      .addCase(confirmarPedido.fulfilled, (estado, accion) => {
        estado.enviando = false;
        estado.items = [];
        estado.ultimoPedido = accion.payload;
      })
      .addCase(confirmarPedido.rejected, (estado, accion) => {
        estado.enviando = false;
        estado.error = accion.payload ?? 'No se pudo confirmar el pedido.';
      })
      .addCase(cerrarSesion, () => estadoInicial);
  },
});

export const { elegirCooperativa, agregarAlCarrito, cambiarCantidad, quitarDelCarrito } =
  carritoSlice.actions;
export const carritoReducer = carritoSlice.reducer;
