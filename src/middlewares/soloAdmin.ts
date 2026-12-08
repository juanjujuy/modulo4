import type { NextFunction, Request, Response } from 'express';

// Las rutas que modifican datos exigen el token de administración (variable de entorno TOKEN_ADMIN).
// Si TOKEN_ADMIN no está configurado o no coincide, se rechaza con 401 (fail-closed).
export function soloAdmin(req: Request, res: Response, next: NextFunction): void {
  const tokenEsperado = process.env.TOKEN_ADMIN;
  const tokenRecibido = req.header('x-token-admin');
  if (!tokenEsperado || tokenRecibido !== tokenEsperado) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  next();
}
