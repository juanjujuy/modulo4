import { Router, type NextFunction, type Request, type Response } from 'express';
import { autenticarUsuario } from '../datos/usuarios.js';

export const rutasAuth = Router();

type ManejadorAsync = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function envolverAsync(manejador: ManejadorAsync) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void manejador(req, res, next).catch(next);
  };
}

interface CredencialesLogin {
  email: string;
  clave: string;
}

function extraerCredenciales(cuerpo: unknown): CredencialesLogin | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    return null;
  }

  const datos = cuerpo as Record<string, unknown>;
  if (
    typeof datos.email !== 'string' ||
    datos.email.trim().length === 0 ||
    typeof datos.clave !== 'string' ||
    datos.clave.trim().length === 0
  ) {
    return null;
  }

  return {
    email: datos.email,
    clave: datos.clave,
  };
}

// POST /auth/login
rutasAuth.post(
  '/auth/login',
  envolverAsync(async (req, res) => {
    const credenciales = extraerCredenciales(req.body);
    if (credenciales === null) {
      res.status(400).json({ error: 'El email y la clave son obligatorios' });
      return;
    }

    const usuario = await autenticarUsuario(credenciales.email, credenciales.clave);
    if (usuario === null) {
      res.status(401).json({ error: 'Credenciales inválidas' });
      return;
    }

    res.status(200).json({ usuario });
  }),
);
