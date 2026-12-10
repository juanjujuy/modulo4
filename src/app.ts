import express, { type NextFunction, type Request, type Response } from 'express';
import { rutasAuth } from './rutas/auth.js';
import { rutasPedidos } from './rutas/pedidos.js';
import { rutasProductos } from './rutas/productos.js';
import { rutasVentas } from './rutas/ventas.js';

interface ErrorSintaxisJson extends SyntaxError {
  status?: number;
  body?: unknown;
}

function esErrorSintaxisJson(error: unknown): error is ErrorSintaxisJson {
  if (!(error instanceof SyntaxError)) {
    return false;
  }
  const candidato = error as ErrorSintaxisJson;
  return candidato.status === 400 && 'body' in candidato;
}

export const app = express();

// CORS liviano para consumo desde Frontend en otro origen/puerto (ej. Vite en localhost:5173).
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.CORS_ORIGIN ?? '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-usuario-rol, x-cooperativa-id');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json());
app.use(rutasAuth);
app.use(rutasProductos);
app.use(rutasPedidos);
app.use(rutasVentas);

// Ruta inexistente: respuesta JSON estándar.
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo centralizado de errores: sintaxis JSON -> 400; otros -> 500 genérico sin filtrar detalles.
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (esErrorSintaxisJson(error)) {
    res.status(400).json({ error: 'JSON inválido' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor' });
});
