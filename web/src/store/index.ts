import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { configurarCliente } from '../api/cliente';
import { carritoReducer } from './carritoSlice';
import { pedidosReducer } from './pedidosSlice';
import { productosReducer } from './productosSlice';
import { cerrarSesion, guardarSesion, sesionReducer } from './sesionSlice';
import { ventasReducer } from './ventasSlice';

const reductorRaiz = combineReducers({
  sesion: sesionReducer,
  productos: productosReducer,
  carrito: carritoReducer,
  pedidos: pedidosReducer,
  ventas: ventasReducer,
});

export type EstadoRaiz = ReturnType<typeof reductorRaiz>;

/** Crea el store y conecta el cliente HTTP con la sesión. */
export function crearStore(estadoPrevio?: Partial<EstadoRaiz>) {
  const store = configureStore({ reducer: reductorRaiz, preloadedState: estadoPrevio });

  configurarCliente({
    obtenerSesion: () => {
      const usuario = store.getState().sesion.usuario;
      return usuario === null ? null : { rol: usuario.rol, cooperativaId: usuario.cooperativaId };
    },
    alNoAutenticado: () => {
      store.dispatch(cerrarSesion());
    },
  });

  let usuarioAnterior = store.getState().sesion.usuario;
  store.subscribe(() => {
    const usuario = store.getState().sesion.usuario;
    if (usuario !== usuarioAnterior) {
      usuarioAnterior = usuario;
      guardarSesion(usuario);
    }
  });

  return store;
}

export type AppStore = ReturnType<typeof crearStore>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<EstadoRaiz>();
