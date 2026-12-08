import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  borrarProducto,
  crearProducto,
  existeCooperativa,
  productosDeCooperativa,
} from '../datos/productos.js';
import { requiereRol } from '../middlewares/autenticacion.js';

export const rutasProductos = Router();

type ManejadorAsync = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function envolverAsync(manejador: ManejadorAsync) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void manejador(req, res, next).catch(next);
  };
}

function enteroPositivoDeTexto(valor: unknown): number | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const texto = valor.trim();
  if (texto === '') {
    return null;
  }
  const n = Number(texto);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function numeroPositivoDeTexto(valor: unknown): number | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const texto = valor.trim();
  if (texto === '') {
    return null;
  }
  const n = Number(texto);
  return Number.isFinite(n) && n > 0 ? n : null;
}

interface CuerpoProductoValido {
  nombre: string;
  precio: number;
  stock: number;
}

type ResultadoValidacionProducto =
  | { valido: true; datos: CuerpoProductoValido }
  | { valido: false; error: string };

function validarCuerpoCrearProducto(cuerpo: unknown): ResultadoValidacionProducto {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    return { valido: false, error: 'Cuerpo de solicitud inválido' };
  }

  const datos = cuerpo as Record<string, unknown>;

  if (typeof datos.nombre !== 'string' || datos.nombre.trim().length === 0) {
    return { valido: false, error: 'nombre inválido' };
  }

  if (typeof datos.precio !== 'number' || !Number.isFinite(datos.precio) || datos.precio <= 0) {
    return { valido: false, error: 'precio inválido' };
  }

  let stock = 0;
  if (datos.stock !== undefined) {
    if (typeof datos.stock !== 'number' || !Number.isInteger(datos.stock) || datos.stock < 0) {
      return { valido: false, error: 'stock inválido' };
    }
    stock = datos.stock;
  }

  return {
    valido: true,
    datos: {
      nombre: datos.nombre.trim(),
      precio: datos.precio,
      stock,
    },
  };
}

// GET /productos?coop=3&pagina=1&precioMax=20000
rutasProductos.get(
  '/productos',
  envolverAsync(async (req, res) => {
    const cooperativaId = enteroPositivoDeTexto(req.query.coop);
    if (cooperativaId === null) {
      res.status(400).json({ error: 'cooperativaId inválido' });
      return;
    }

    const pagina = req.query.pagina === undefined ? 1 : enteroPositivoDeTexto(req.query.pagina);
    if (pagina === null) {
      res.status(400).json({ error: 'pagina inválida' });
      return;
    }

    let precioMax: number | undefined;
    if (req.query.precioMax !== undefined) {
      const valor = numeroPositivoDeTexto(req.query.precioMax);
      if (valor === null) {
        res.status(400).json({ error: 'precioMax inválido' });
        return;
      }
      precioMax = valor;
    }

    if (!existeCooperativa(cooperativaId)) {
      res.status(404).json({ error: 'Cooperativa no encontrada' });
      return;
    }

    const lista = await productosDeCooperativa(cooperativaId, pagina, precioMax);
    res.json(lista);
  }),
);

// POST /productos: alta de un producto nuevo para la cooperativa autenticada
rutasProductos.post(
  '/productos',
  requiereRol('cooperativa'),
  envolverAsync(async (req, res) => {
    const cooperativaAutenticadaId = req.sesion?.cooperativaId ?? null;
    if (cooperativaAutenticadaId === null) {
      res.status(401).json({ error: 'Autenticación requerida' });
      return;
    }

    const validacion = validarCuerpoCrearProducto(req.body);
    if (!validacion.valido) {
      res.status(400).json({ error: validacion.error });
      return;
    }

    // cooperativaId siempre proviene de la sesión autenticada, ignorando req.body.cooperativaId.
    const nuevo = await crearProducto({
      cooperativaId: cooperativaAutenticadaId,
      nombre: validacion.datos.nombre,
      precio: validacion.datos.precio,
      stock: validacion.datos.stock,
    });
    res.status(201).json(nuevo);
  }),
);

// DELETE /productos/:id: borra solo si pertenece a la cooperativa autenticada
rutasProductos.delete(
  '/productos/:id',
  requiereRol('cooperativa'),
  envolverAsync(async (req, res) => {
    const cooperativaAutenticadaId = req.sesion?.cooperativaId ?? null;
    if (cooperativaAutenticadaId === null) {
      res.status(401).json({ error: 'Autenticación requerida' });
      return;
    }

    const id = enteroPositivoDeTexto(req.params.id);
    if (id === null) {
      res.status(400).json({ error: 'id inválido' });
      return;
    }

    if (!(await borrarProducto(id, cooperativaAutenticadaId))) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }

    res.status(204).end();
  }),
);
