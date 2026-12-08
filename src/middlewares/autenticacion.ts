import type { NextFunction, Request, Response } from 'express';
import { existeCooperativa } from '../datos/productos.js';
import type { RolUsuario } from '../datos/usuarios.js';

export interface SesionAutenticada {
  rol: RolUsuario;
  cooperativaId: number | null;
}

declare global {
  namespace Express {
    interface Request {
      sesion?: SesionAutenticada;
    }
  }
}

function esRolValido(valor: string | undefined): valor is RolUsuario {
  return valor === 'cooperativa' || valor === 'comprador';
}

function parsearCooperativaId(valor: string | undefined): number | null {
  if (valor === undefined || !/^\d+$/.test(valor)) {
    return null;
  }
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id < 1 || !existeCooperativa(id)) {
    return null;
  }
  return id;
}

/**
 * Exige una sesión autenticada con el rol indicado.
 * Orden determinista de validación:
 * 1. `x-usuario-rol` presente y válido (`'cooperativa' | 'comprador'`) -> 401 si falla.
 * 2. Coincidencia del rol con `rolRequerido` -> 403 si falla.
 * 3. Si `rolRequerido === 'cooperativa'`, valida `x-cooperativa-id` (`/^\d+$/`, >= 1, existente) -> 401 si falla.
 */
export function requiereRol(rolRequerido: RolUsuario) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const rolHeader = req.header('x-usuario-rol');
    if (!esRolValido(rolHeader)) {
      res.status(401).json({ error: 'Autenticación requerida' });
      return;
    }

    if (rolHeader !== rolRequerido) {
      res.status(403).json({ error: 'Permisos insuficientes para este recurso' });
      return;
    }

    if (rolRequerido === 'cooperativa') {
      const cooperativaId = parsearCooperativaId(req.header('x-cooperativa-id'));
      if (cooperativaId === null) {
        res.status(401).json({ error: 'Autenticación requerida' });
        return;
      }
      req.sesion = { rol: 'cooperativa', cooperativaId };
      next();
      return;
    }

    req.sesion = { rol: 'comprador', cooperativaId: null };
    next();
  };
}
