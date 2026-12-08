import { useEffect } from 'react';
import { Aviso } from '../componentes/Aviso';
import { formatearFecha, formatearPesos } from '../formato';
import { ETIQUETA_ESTADO, siguienteEstado } from '../negocio/reglas';
import { useAppDispatch, useAppSelector } from '../store';
import {
  avanzarPedido,
  cargarPedidos,
  elegirFiltro,
  type FiltroEstado,
} from '../store/pedidosSlice';
import type { EstadoPedido } from '../tipos';

const FILTROS: readonly { valor: FiltroEstado; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'recibido', etiqueta: 'Recibidos' },
  { valor: 'preparado', etiqueta: 'Preparados' },
  { valor: 'entregado', etiqueta: 'Entregados' },
];

const ACCION_SIGUIENTE: Readonly<Record<EstadoPedido, string>> = {
  recibido: 'Marcar como preparado',
  preparado: 'Marcar como entregado',
  entregado: '',
};

export function Pedidos() {
  const dispatch = useAppDispatch();
  const { lista, filtro, cargando, error, actualizandoId } = useAppSelector(
    (estado) => estado.pedidos,
  );

  useEffect(() => {
    void dispatch(cargarPedidos(filtro));
  }, [dispatch, filtro]);

  return (
    <section className="pantalla">
      <h1>Pedidos</h1>

      <div className="filtros" role="group" aria-label="Filtrar por estado">
        {FILTROS.map(({ valor, etiqueta }) => (
          <button
            key={valor}
            type="button"
            className="filtro"
            aria-pressed={filtro === valor}
            onClick={() => dispatch(elegirFiltro(valor))}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {error !== null && <Aviso tipo="error">{error}</Aviso>}
      {cargando && lista.length === 0 && <p className="nota">Cargando pedidos…</p>}
      {!cargando && error === null && lista.length === 0 && (
        <p className="vacio">No hay pedidos {filtro === 'todos' ? 'todavía' : 'en este estado'}.</p>
      )}

      <ol className="pedidos">
        {lista.map((pedido) => {
          const proximo = siguienteEstado(pedido.estado);
          return (
            <li key={pedido.id} className="pedido-tarjeta">
              <div className="pedido-tarjeta__cabecera">
                <h2>Pedido n.º {pedido.id}</h2>
                <span className={`estado estado--${pedido.estado}`}>
                  {ETIQUETA_ESTADO[pedido.estado]}
                </span>
              </div>
              <p className="nota">Recibido el {formatearFecha(pedido.creadoEn)}</p>
              <ul className="pedido-tarjeta__items">
                {pedido.items.map((item) => (
                  <li key={item.productoId}>
                    {item.cantidad} × {item.nombre}
                    <span className="numero">{formatearPesos(item.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="pedido-tarjeta__pie">
                <strong>{formatearPesos(pedido.total)}</strong>
                {proximo !== null && (
                  <button
                    type="button"
                    className="boton"
                    disabled={actualizandoId === pedido.id}
                    onClick={() => void dispatch(avanzarPedido(pedido))}
                  >
                    {ACCION_SIGUIENTE[pedido.estado]}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
