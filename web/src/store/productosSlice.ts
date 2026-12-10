import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { llamarApi, mensajeDeError } from '../api/cliente';
import type { DatosProducto, Producto } from '../tipos';
import { cerrarSesion } from './sesionSlice';

/** La API pagina de a 20 productos. */
const TAMANIO_PAGINA = 20;
const MAXIMO_PAGINAS = 50;

export interface EstadoProductos {
  cooperativaId: number | null;
  lista: Producto[];
  cargando: boolean;
  error: string | null;
}

const estadoInicial: EstadoProductos = {
  cooperativaId: null,
  lista: [],
  cargando: false,
  error: null,
};

type Rechazo = { rejectValue: string };

export const cargarProductos = createAsyncThunk<Producto[], number, Rechazo>(
  'productos/cargar',
  async (cooperativaId, { rejectWithValue }) => {
    try {
      const todos: Producto[] = [];
      for (let pagina = 1; pagina <= MAXIMO_PAGINAS; pagina += 1) {
        const lote = await llamarApi<Producto[]>(
          `/productos?coop=${cooperativaId}&pagina=${pagina}`,
        );
        todos.push(...lote);
        if (lote.length < TAMANIO_PAGINA) {
          break;
        }
      }
      return todos;
    } catch (error) {
      return rejectWithValue(mensajeDeError(error));
    }
  },
);

export const crearProducto = createAsyncThunk<Producto, DatosProducto, Rechazo>(
  'productos/crear',
  async (datos, { rejectWithValue }) => {
    try {
      return await llamarApi<Producto>('/productos', { metodo: 'POST', cuerpo: datos });
    } catch (error) {
      return rejectWithValue(mensajeDeError(error));
    }
  },
);

export const editarProducto = createAsyncThunk<
  Producto,
  { id: number; datos: DatosProducto },
  Rechazo
>('productos/editar', async ({ id, datos }, { rejectWithValue }) => {
  try {
    return await llamarApi<Producto>(`/productos/${id}`, { metodo: 'PUT', cuerpo: datos });
  } catch (error) {
    return rejectWithValue(mensajeDeError(error));
  }
});

export const borrarProducto = createAsyncThunk<number, number, Rechazo>(
  'productos/borrar',
  async (id, { rejectWithValue }) => {
    try {
      await llamarApi<void>(`/productos/${id}`, { metodo: 'DELETE' });
      return id;
    } catch (error) {
      return rejectWithValue(mensajeDeError(error));
    }
  },
);

const productosSlice = createSlice({
  name: 'productos',
  initialState: estadoInicial,
  reducers: {
    /** Refleja en el catálogo el stock descontado por un pedido confirmado. */
    descontarStock(estado, accion: { payload: { productoId: number; cantidad: number }[] }) {
      for (const { productoId, cantidad } of accion.payload) {
        const producto = estado.lista.find((p) => p.id === productoId);
        if (producto) {
          producto.stock = Math.max(0, producto.stock - cantidad);
        }
      }
    },
  },
  extraReducers: (constructor) => {
    constructor
      .addCase(cargarProductos.pending, (estado, accion) => {
        estado.cargando = true;
        estado.error = null;
        if (estado.cooperativaId !== accion.meta.arg) {
          estado.lista = [];
        }
        estado.cooperativaId = accion.meta.arg;
      })
      .addCase(cargarProductos.fulfilled, (estado, accion) => {
        estado.cargando = false;
        estado.lista = accion.payload;
      })
      .addCase(cargarProductos.rejected, (estado, accion) => {
        estado.cargando = false;
        estado.lista = [];
        estado.error = accion.payload ?? 'No se pudieron cargar los productos.';
      })
      .addCase(crearProducto.fulfilled, (estado, accion) => {
        estado.lista.push(accion.payload);
      })
      .addCase(editarProducto.fulfilled, (estado, accion) => {
        const indice = estado.lista.findIndex((p) => p.id === accion.payload.id);
        if (indice >= 0) {
          estado.lista[indice] = accion.payload;
        }
      })
      .addCase(borrarProducto.fulfilled, (estado, accion) => {
        estado.lista = estado.lista.filter((p) => p.id !== accion.payload);
      })
      .addCase(cerrarSesion, () => estadoInicial);
  },
});

export const { descontarStock } = productosSlice.actions;
export const productosReducer = productosSlice.reducer;
