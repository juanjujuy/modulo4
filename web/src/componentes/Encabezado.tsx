import { Enlace } from '../rutas/enrutador';
import { useAppDispatch, useAppSelector } from '../store';
import { cerrarSesion } from '../store/sesionSlice';

/** Estratos de los cerros de la Quebrada: la firma visual de la feria. */
function Estratos() {
  return (
    <div className="estratos" aria-hidden="true">
      <span /> <span /> <span /> <span /> <span /> <span /> <span />
    </div>
  );
}

export function Encabezado() {
  const usuario = useAppSelector((estado) => estado.sesion.usuario);
  const dispatch = useAppDispatch();

  return (
    <header className="encabezado">
      <Estratos />
      <div className="encabezado__barra">
        <Enlace a="/" className="marca">
          Feria Andina
        </Enlace>

        {usuario !== null && (
          <nav aria-label="Secciones" className="navegacion">
            {usuario.rol === 'cooperativa' ? (
              <>
                <Enlace a="/productos">Mis productos</Enlace>
                <Enlace a="/pedidos">Pedidos</Enlace>
                <Enlace a="/ventas">Ventas</Enlace>
              </>
            ) : (
              <Enlace a="/catalogo">Catálogo</Enlace>
            )}
          </nav>
        )}

        <div className="sesion">
          {usuario === null ? (
            <Enlace a="/ingresar" className="boton boton--secundario">
              Ingresar
            </Enlace>
          ) : (
            <>
              <span className="sesion__nombre">
                {usuario.nombre}
                <small>{usuario.rol === 'cooperativa' ? 'Cooperativa' : 'Comprador'}</small>
              </span>
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => dispatch(cerrarSesion())}
              >
                Salir
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
