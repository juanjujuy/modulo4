import { Router, type NextFunction, type Request, type Response } from 'express';
import { obtenerPanelVentas } from '../datos/ventas.js';
import { requiereRol } from '../middlewares/autenticacion.js';

export const rutasVentas = Router();

type ManejadorAsync = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function envolverAsync(manejador: ManejadorAsync) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void manejador(req, res, next).catch(next);
  };
}

// GET /ventas: panel de ventas agrupado por producto y por mes para la cooperativa autenticada
rutasVentas.get(
  '/ventas',
  requiereRol('cooperativa'),
  envolverAsync(async (req, res) => {
    const cooperativaAutenticadaId = req.sesion?.cooperativaId ?? null;
    if (cooperativaAutenticadaId === null) {
      res.status(401).json({ error: 'Autenticación requerida' });
      return;
    }

    const panel = await obtenerPanelVentas(cooperativaAutenticadaId);
    res.status(200).json(panel);
  }),
);
