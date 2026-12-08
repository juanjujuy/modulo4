import { useEffect, useState, type FormEvent } from 'react';
import { Aviso } from '../componentes/Aviso';
import { formatearPesos } from '../formato';
import {
  campoDeErrorApi,
  validarProducto,
  type CampoProducto,
  type ErroresProducto,
  type FormularioProducto,
} from '../negocio/reglas';
import { useAppDispatch, useAppSelector } from '../store';
import {
  borrarProducto,
  cargarProductos,
  crearProducto,
  editarProducto,
} from '../store/productosSlice';
import type { Producto } from '../tipos';

const FORMULARIO_VACIO: FormularioProducto = { nombre: '', precio: '', stock: '0', categoria: '' };

function aFormulario(producto: Producto): FormularioProducto {
  return {
    nombre: producto.nombre,
    precio: String(producto.precio),
    stock: String(producto.stock),
    categoria: producto.categoria ?? '',
  };
}

interface PropsCampo {
  campo: CampoProducto;
  etiqueta: string;
  tipo?: 'text' | 'number';
  paso?: string;
  formulario: FormularioProducto;
  errores: ErroresProducto;
  alCambiar: (campo: CampoProducto, valor: string) => void;
}

function Campo({ campo, etiqueta, tipo = 'text', paso, formulario, errores, alCambiar }: PropsCampo) {
  const error = errores[campo];
  const idError = `error-${campo}`;
  return (
    <label className={error ? 'campo campo--error' : 'campo'}>
      {etiqueta}
      <input
        name={campo}
        type={tipo}
        step={paso}
        min={tipo === 'number' ? 0 : undefined}
        value={formulario[campo]}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        onChange={(e) => alCambiar(campo, e.target.value)}
      />
      {error && (
        <span className="campo__error" id={idError}>
          {error}
        </span>
      )}
    </label>
  );
}

export function MisProductos() {
  const dispatch = useAppDispatch();
  const cooperativaId = useAppSelector((estado) => estado.sesion.usuario?.cooperativaId ?? null);
  const { lista, cargando, error } = useAppSelector((estado) => estado.productos);

  const [formulario, setFormulario] = useState<FormularioProducto>(FORMULARIO_VACIO);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [errores, setErrores] = useState<ErroresProducto>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (cooperativaId !== null) {
      void dispatch(cargarProductos(cooperativaId));
    }
  }, [dispatch, cooperativaId]);

  const alCambiar = (campo: CampoProducto, valor: string) => {
    setFormulario((previo) => ({ ...previo, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
  };

  const reiniciar = () => {
    setFormulario(FORMULARIO_VACIO);
    setEditandoId(null);
    setErrores({});
    setErrorGeneral(null);
  };

  const alEnviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setConfirmacion(null);
    const validacion = validarProducto(formulario);
    if (!validacion.valido) {
      setErrores(validacion.errores);
      return;
    }
    setGuardando(true);
    const resultado =
      editandoId === null
        ? await dispatch(crearProducto(validacion.datos))
        : await dispatch(editarProducto({ id: editandoId, datos: validacion.datos }));
    setGuardando(false);

    if (crearProducto.fulfilled.match(resultado) || editarProducto.fulfilled.match(resultado)) {
      setConfirmacion(
        editandoId === null
          ? `Agregaste «${resultado.payload.nombre}».`
          : `Guardaste los cambios de «${resultado.payload.nombre}».`,
      );
      reiniciar();
      return;
    }
    const mensaje = resultado.payload ?? 'No se pudo guardar el producto.';
    const campo = campoDeErrorApi(mensaje);
    if (campo !== null) {
      setErrores({ [campo]: mensaje });
    } else {
      setErrorGeneral(mensaje);
    }
  };

  const alEditar = (producto: Producto) => {
    setEditandoId(producto.id);
    setFormulario(aFormulario(producto));
    setErrores({});
    setErrorGeneral(null);
    setConfirmacion(null);
  };

  const alBorrar = async (producto: Producto) => {
    if (!window.confirm(`¿Dar de baja «${producto.nombre}»? Deja de aparecer en el catálogo.`)) {
      return;
    }
    const resultado = await dispatch(borrarProducto(producto.id));
    if (borrarProducto.fulfilled.match(resultado)) {
      setConfirmacion(`Diste de baja «${producto.nombre}».`);
      if (editandoId === producto.id) {
        reiniciar();
      }
    } else {
      setErrorGeneral(resultado.payload ?? 'No se pudo dar de baja el producto.');
    }
  };

  return (
    <section className="pantalla">
      <h1>Mis productos</h1>

      <div className="dos-columnas">
        <form onSubmit={alEnviar} className="formulario panel" noValidate>
          <h2>{editandoId === null ? 'Agregar producto' : 'Editar producto'}</h2>
          <Campo campo="nombre" etiqueta="Nombre" {...{ formulario, errores, alCambiar }} />
          <div className="fila-campos">
            <Campo
              campo="precio"
              etiqueta="Precio (ARS)"
              tipo="number"
              paso="0.01"
              {...{ formulario, errores, alCambiar }}
            />
            <Campo
              campo="stock"
              etiqueta="Stock"
              tipo="number"
              paso="1"
              {...{ formulario, errores, alCambiar }}
            />
          </div>
          <Campo
            campo="categoria"
            etiqueta="Categoría (opcional)"
            {...{ formulario, errores, alCambiar }}
          />

          {errorGeneral !== null && <Aviso tipo="error">{errorGeneral}</Aviso>}

          <div className="acciones">
            <button type="submit" className="boton" disabled={guardando}>
              {editandoId === null ? 'Agregar producto' : 'Guardar cambios'}
            </button>
            {editandoId !== null && (
              <button type="button" className="boton boton--secundario" onClick={reiniciar}>
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div>
          {confirmacion !== null && <Aviso tipo="exito">{confirmacion}</Aviso>}
          {error !== null && <Aviso tipo="error">{error}</Aviso>}
          {cargando && lista.length === 0 && <p className="nota">Cargando productos…</p>}
          {!cargando && error === null && lista.length === 0 && (
            <p className="vacio">Todavía no cargaste productos. Agregá el primero con el formulario.</p>
          )}

          {lista.length > 0 && (
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Producto</th>
                  <th scope="col" className="numero">Precio</th>
                  <th scope="col" className="numero">Stock</th>
                  <th scope="col"><span className="solo-lector">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((producto) => (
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
                        onClick={() => alEditar(producto)}
                        aria-label={`Editar ${producto.nombre}`}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="boton-texto boton-texto--peligro"
                        onClick={() => void alBorrar(producto)}
                        aria-label={`Dar de baja ${producto.nombre}`}
                      >
                        Dar de baja
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
