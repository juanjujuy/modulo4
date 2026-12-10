import { Enlace } from '../rutas/enrutador';
import { useAppSelector } from '../store';

export function Inicio() {
  const usuario = useAppSelector((estado) => estado.sesion.usuario);

  return (
    <section className="inicio">
      <h1>Lo que hacen las cooperativas de la Quebrada y la Puna, en un solo lugar.</h1>
      <p className="inicio__bajada">
        Las cooperativas publican sus productos y siguen sus pedidos. Los compradores arman su
        pedido con el stock real de cada una.
      </p>

      {usuario === null && (
        <Enlace a="/ingresar" className="boton">
          Ingresar a la feria
        </Enlace>
      )}

      {usuario?.rol === 'cooperativa' && (
        <ul className="accesos">
          <li>
            <Enlace a="/productos">Mis productos</Enlace>
            <span>Cargá productos y mantené el stock al día.</span>
          </li>
          <li>
            <Enlace a="/pedidos">Pedidos</Enlace>
            <span>Marcá cada pedido como preparado y después como entregado.</span>
          </li>
          <li>
            <Enlace a="/ventas">Ventas</Enlace>
            <span>Mirá qué se vende más, por producto y por mes.</span>
          </li>
        </ul>
      )}

      {usuario?.rol === 'comprador' && (
        <ul className="accesos">
          <li>
            <Enlace a="/catalogo">Catálogo</Enlace>
            <span>Elegí una cooperativa y armá tu pedido.</span>
          </li>
        </ul>
      )}
    </section>
  );
}
