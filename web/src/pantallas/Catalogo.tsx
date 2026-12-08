import { useEffect, useState, type FormEvent } from 'react';
import { Aviso } from '../componentes/Aviso';
import { formatearPesos } from '../formato';
import { cantidadDisponible, totalEstimado } from '../negocio/reglas';
import { useAppDispatch, useAppSelector } from '../store';
import {
  agregarAlCarrito,
  cambiarCantidad,
  confirmarPedido,
  elegirCooperativa,
  quitarDelCarrito,
} from '../store/carritoSlice';
import { cargarProductos } from '../store/productosSlice';

const COOPERATIVA_INICIAL = 1;

export function Catalogo() {
  const dispatch = useAppDispatch();
  const productos = useAppSelector((estado) => estado.productos);
  const carrito = useAppSelector((estado) => estado.carrito);
  const cooperativaId = carrito.cooperativaId ?? COOPERATIVA_INICIAL;
  const [cooperativaTexto, setCooperativaTexto] = useState(String(cooperativaId));

  useEffect(() => {
    dispatch(elegirCooperativa(cooperativaId));
    void dispatch(cargarProductos(cooperativaId));
  }, [dispatch, cooperativaId]);

  const alElegirCooperativa = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const id = Number(cooperativaTexto);
    if (Number.isInteger(id) && id > 0) {
      dispatch(elegirCooperativa(id));
    }
  };

  const enCarrito = (productoId: number) =>
    carrito.items.find((i) => i.productoId === productoId)?.cantidad ?? 0;

  const stockDe = (productoId: number) =>
    productos.lista.find((p) => p.id === productoId)?.stock ?? 0;

  return (
    <section className="pantalla">
      <h1>Catálogo</h1>

      <form className="elegir-cooperativa" onSubmit={alElegirCooperativa}>
        <label>
          N.º de cooperativa
          <input
            type="number"
            min={1}
            step={1}
            value={cooperativaTexto}
            onChange={(e) => setCooperativaTexto(e.target.value)}
          />
        </label>
        <button type="submit" className="boton boton--secundario">
          Ver productos
        </button>
        <p className="nota">Cambiar de cooperativa vacía el pedido: cada pedido es de una sola.</p>
      </form>

      <div className="dos-columnas dos-columnas--invertida">
        <div>
          {productos.error !== null && <Aviso tipo="error">{productos.error}</Aviso>}
          {productos.cargando && productos.lista.length === 0 && (
            <p className="nota">Cargando productos…</p>
          )}
          {!productos.cargando && productos.error === null && productos.lista.length === 0 && (
            <p className="vacio">Esta cooperativa no tiene productos publicados.</p>
          )}

          {productos.lista.length > 0 && (
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Producto</th>
                  <th scope="col" className="numero">Precio</th>
                  <th scope="col" className="numero">Disponibles</th>
                  <th scope="col"><span className="solo-lector">Agregar</span></th>
                </tr>
              </thead>
              <tbody>
                {productos.lista.map((producto) => {
                  const disponible = cantidadDisponible(producto.stock, enCarrito(producto.id));
                  return (
                    <tr key={producto.id} className={producto.stock === 0 ? 'sin-stock' : undefined}>
                      <td>
                        {producto.nombre}
                        {producto.categoria && <small className="categoria">{producto.categoria}</small>}
                      </td>
                      <td className="numero">{formatearPesos(producto.precio)}</td>
                      <td className="numero">
                        {producto.stock === 0 ? (
                          <span className="etiqueta etiqueta--ocre">Sin stock</span>
                        ) : (
                          producto.stock
                        )}
                      </td>
                      <td className="acciones-fila">
                        <button
                          type="button"
                          className="boton-texto"
                          disabled={disponible === 0}
                          onClick={() => dispatch(agregarAlCarrito(producto))}
                          aria-label={`Agregar ${producto.nombre} al pedido`}
                        >
                          Agregar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <aside className="panel pedido" aria-labelledby="titulo-pedido">
          <h2 id="titulo-pedido">Tu pedido</h2>

          {carrito.ultimoPedido !== null && (
            <Aviso tipo="exito">
              Confirmaste el pedido n.º {carrito.ultimoPedido.id} por{' '}
              {formatearPesos(carrito.ultimoPedido.total)}. La cooperativa ya lo recibió.
            </Aviso>
          )}

          {carrito.items.length === 0 ? (
            <p className="vacio">Agregá productos del catálogo para armar tu pedido.</p>
          ) : (
            <>
              <ul className="pedido__items">
                {carrito.items.map((item) => (
                  <li key={item.productoId}>
                    <span className="pedido__nombre">{item.nombre}</span>
                    <input
                      type="number"
                      min={1}
                      max={stockDe(item.productoId)}
                      step={1}
                      value={item.cantidad}
                      aria-label={`Cantidad de ${item.nombre}`}
                      onChange={(e) =>
                        dispatch(
                          cambiarCantidad({
                            productoId: item.productoId,
                            cantidad: Number(e.target.value),
                            stock: stockDe(item.productoId),
                          }),
                        )
                      }
                    />
                    <span className="numero">{formatearPesos(item.precio * item.cantidad)}</span>
                    <button
                      type="button"
                      className="boton-texto boton-texto--peligro"
                      onClick={() => dispatch(quitarDelCarrito(item.productoId))}
                      aria-label={`Quitar ${item.nombre}`}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
              <p className="pedido__total">
                Total estimado <strong>{formatearPesos(totalEstimado(carrito.items))}</strong>
              </p>
              <p className="nota">El total final lo calcula la cooperativa al confirmar.</p>
            </>
          )}

          {carrito.error !== null && <Aviso tipo="error">{carrito.error}</Aviso>}

          <button
            type="button"
            className="boton"
            disabled={carrito.items.length === 0 || carrito.enviando}
            onClick={() => void dispatch(confirmarPedido())}
          >
            {carrito.enviando ? 'Confirmando…' : 'Confirmar pedido'}
          </button>
        </aside>
      </div>
    </section>
  );
}
