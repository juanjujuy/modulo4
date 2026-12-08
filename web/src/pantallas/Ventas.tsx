import { useEffect, useState } from 'react';
import { Aviso } from '../componentes/Aviso';
import { formatearMes, formatearPesos } from '../formato';
import { esMesValido } from '../negocio/reglas';
import { useAppDispatch, useAppSelector } from '../store';
import { cargarVentas } from '../store/ventasSlice';

export function Ventas() {
  const dispatch = useAppDispatch();
  const { panel, cargando, error } = useAppSelector((estado) => estado.ventas);
  const [mes, setMes] = useState('');

  useEffect(() => {
    void dispatch(cargarVentas());
  }, [dispatch]);

  const filtroActivo = esMesValido(mes);
  const meses = panel?.porMes ?? [];
  const mesesVisibles = filtroActivo ? meses.filter((m) => m.mes === mes) : meses;

  return (
    <section className="pantalla">
      <h1>Ventas</h1>

      {error !== null && <Aviso tipo="error">{error}</Aviso>}
      {cargando && panel === null && <p className="nota">Cargando ventas…</p>}

      {panel !== null && (
        <>
          <dl className="resumen">
            <div>
              <dt>Ingresos</dt>
              <dd>{formatearPesos(panel.resumen.montoTotal)}</dd>
            </div>
            <div>
              <dt>Unidades vendidas</dt>
              <dd>{panel.resumen.totalUnidades}</dd>
            </div>
            <div>
              <dt>Pedidos</dt>
              <dd>{panel.resumen.totalPedidos}</dd>
            </div>
          </dl>

          <div className="dos-columnas">
            <div>
              <h2>Por producto</h2>
              {panel.porProducto.length === 0 ? (
                <p className="vacio">Sin ventas todavía.</p>
              ) : (
                <table className="tabla">
                  <thead>
                    <tr>
                      <th scope="col">Producto</th>
                      <th scope="col" className="numero">Unidades</th>
                      <th scope="col" className="numero">Ingreso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {panel.porProducto.map((venta) => (
                      <tr key={venta.productoId}>
                        <td>{venta.nombre}</td>
                        <td className="numero">{venta.unidadesVendidas}</td>
                        <td className="numero">{formatearPesos(venta.montoTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div>
              <div className="titulo-con-control">
                <h2>Por mes</h2>
                <label className="control-mes">
                  Mes
                  <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
                </label>
                {mes !== '' && (
                  <button type="button" className="boton-texto" onClick={() => setMes('')}>
                    Ver todos
                  </button>
                )}
              </div>

              {mesesVisibles.length === 0 ? (
                <p className="vacio">
                  {filtroActivo ? `Sin ventas en ${formatearMes(mes)}.` : 'Sin ventas todavía.'}
                </p>
              ) : (
                <table className="tabla">
                  <thead>
                    <tr>
                      <th scope="col">Mes</th>
                      <th scope="col" className="numero">Pedidos</th>
                      <th scope="col" className="numero">Unidades</th>
                      <th scope="col" className="numero">Ingreso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mesesVisibles.map((venta) => (
                      <tr key={venta.mes}>
                        <td>{formatearMes(venta.mes)}</td>
                        <td className="numero">{venta.cantidadPedidos}</td>
                        <td className="numero">{venta.unidadesVendidas}</td>
                        <td className="numero">{formatearPesos(venta.montoTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
