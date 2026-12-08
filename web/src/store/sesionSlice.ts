import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { ErrorApi, llamarApi, mensajeDeError } from '../api/cliente';
import type { CredencialesLogin, RespuestaLogin, UsuarioPublico } from '../tipos';

export const CLAVE_ALMACENAMIENTO = 'feria-andina-sesion';

export interface EstadoSesion {
  usuario: UsuarioPublico | null;
  cargando: boolean;
  error: string | null;
}

function esUsuarioPublico(valor: unknown): valor is UsuarioPublico {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }
  const u = valor as Record<string, unknown>;
  return (
    typeof u.id === 'number' &&
    typeof u.nombre === 'string' &&
    typeof u.email === 'string' &&
    (u.rol === 'cooperativa' || u.rol === 'comprador') &&
    (typeof u.cooperativaId === 'number' || u.cooperativaId === null)
  );
}

/** La sesión dura lo que la pestaña (sessionStorage); nunca se guarda la clave. */
export function leerSesionGuardada(): UsuarioPublico | null {
  try {
    const texto = window.sessionStorage.getItem(CLAVE_ALMACENAMIENTO);
    if (texto === null) {
      return null;
    }
    const valor: unknown = JSON.parse(texto);
    return esUsuarioPublico(valor) ? valor : null;
  } catch {
    return null;
  }
}

export function guardarSesion(usuario: UsuarioPublico | null): void {
  if (usuario === null) {
    window.sessionStorage.removeItem(CLAVE_ALMACENAMIENTO);
  } else {
    window.sessionStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(usuario));
  }
}

export const iniciarSesion = createAsyncThunk<
  UsuarioPublico,
  CredencialesLogin,
  { rejectValue: string }
>('sesion/iniciar', async (credenciales, { rejectWithValue }) => {
  try {
    const respuesta = await llamarApi<RespuestaLogin>('/auth/login', {
      metodo: 'POST',
      cuerpo: credenciales,
    });
    return respuesta.usuario;
  } catch (error) {
    // 401: mismo mensaje exista o no el usuario.
    if (error instanceof ErrorApi && error.estado === 401) {
      return rejectWithValue('Email o clave incorrectos.');
    }
    return rejectWithValue(mensajeDeError(error));
  }
});

export function crearEstadoInicialSesion(): EstadoSesion {
  return { usuario: leerSesionGuardada(), cargando: false, error: null };
}

const sesionSlice = createSlice({
  name: 'sesion',
  initialState: crearEstadoInicialSesion,
  reducers: {
    cerrarSesion(estado) {
      estado.usuario = null;
      estado.error = null;
      estado.cargando = false;
    },
  },
  extraReducers: (constructor) => {
    constructor
      .addCase(iniciarSesion.pending, (estado) => {
        estado.cargando = true;
        estado.error = null;
      })
      .addCase(iniciarSesion.fulfilled, (estado, accion) => {
        estado.cargando = false;
        estado.usuario = accion.payload;
      })
      .addCase(iniciarSesion.rejected, (estado, accion) => {
        estado.cargando = false;
        estado.usuario = null;
        estado.error = accion.payload ?? 'No se pudo iniciar sesión.';
      });
  },
});

export const { cerrarSesion } = sesionSlice.actions;
export const sesionReducer = sesionSlice.reducer;
