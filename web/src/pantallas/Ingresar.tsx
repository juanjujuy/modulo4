import { useState, type FormEvent } from 'react';
import { Aviso } from '../componentes/Aviso';
import { navegar } from '../rutas/enrutador';
import { useAppDispatch, useAppSelector } from '../store';
import { iniciarSesion } from '../store/sesionSlice';

export function Ingresar() {
  const dispatch = useAppDispatch();
  const { cargando, error } = useAppSelector((estado) => estado.sesion);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');

  const alEnviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const resultado = await dispatch(iniciarSesion({ email: email.trim(), clave }));
    if (iniciarSesion.fulfilled.match(resultado)) {
      navegar(resultado.payload.rol === 'cooperativa' ? '/productos' : '/catalogo');
    }
  };

  return (
    <section className="ingresar">
      <h1>Ingresar</h1>
      <p>Entrá con el email de tu cooperativa o con tu cuenta de comprador.</p>

      <form onSubmit={alEnviar} className="formulario" noValidate>
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Clave
          <input
            type="password"
            name="clave"
            autoComplete="current-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </label>

        {error !== null && <Aviso tipo="error">{error}</Aviso>}

        <button
          type="submit"
          className="boton"
          disabled={cargando || email.trim() === '' || clave === ''}
        >
          {cargando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </section>
  );
}
