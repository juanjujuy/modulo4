import type { ReactNode } from 'react';
import { Aviso } from './componentes/Aviso';
import { Encabezado } from './componentes/Encabezado';
import { Catalogo } from './pantallas/Catalogo';
import { Ingresar } from './pantallas/Ingresar';
import { Inicio } from './pantallas/Inicio';
import { MisProductos } from './pantallas/MisProductos';
import { Pedidos } from './pantallas/Pedidos';
import { Ventas } from './pantallas/Ventas';
import { Enlace, useRuta, type Ruta } from './rutas/enrutador';
import { useAppSelector } from './store';
import type { RolUsuario } from './tipos';

/** Qué rol puede abrir cada pantalla. Las que no figuran son públicas. */
const ROL_POR_RUTA: Partial<Record<Ruta, RolUsuario>> = {
  '/productos': 'cooperativa',
  '/pedidos': 'cooperativa',
  '/ventas': 'cooperativa',
  '/catalogo': 'comprador',
};

const PANTALLAS: Record<Ruta, () => ReactNode> = {
  '/': () => <Inicio />,
  '/ingresar': () => <Ingresar />,
  '/productos': () => <MisProductos />,
  '/catalogo': () => <Catalogo />,
  '/pedidos': () => <Pedidos />,
  '/ventas': () => <Ventas />,
};

function Contenido() {
  const ruta = useRuta();
  const usuario = useAppSelector((estado) => estado.sesion.usuario);
  const rolRequerido = ROL_POR_RUTA[ruta];

  if (rolRequerido !== undefined && usuario === null) {
    return <Ingresar />;
  }

  if (rolRequerido !== undefined && usuario !== null && usuario.rol !== rolRequerido) {
    return (
      <section className="pantalla">
        <h1>Esta sección no es para tu cuenta</h1>
        <Aviso tipo="info">
          {rolRequerido === 'cooperativa'
            ? 'Solo las cooperativas pueden gestionar productos, pedidos y ventas.'
            : 'Solo los compradores pueden armar pedidos.'}
        </Aviso>
        <Enlace a="/" className="boton boton--secundario">
          Volver al inicio
        </Enlace>
      </section>
    );
  }

  return PANTALLAS[ruta]();
}

export function App() {
  return (
    <>
      <Encabezado />
      <main className="contenido">
        <Contenido />
      </main>
    </>
  );
}
