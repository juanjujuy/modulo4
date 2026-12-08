import type { ReactNode } from 'react';

interface PropsAviso {
  tipo: 'error' | 'exito' | 'info';
  children: ReactNode;
}

/** Mensaje de estado. Los errores se anuncian a lectores de pantalla de inmediato. */
export function Aviso({ tipo, children }: PropsAviso) {
  return (
    <p className={`aviso aviso--${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  );
}
