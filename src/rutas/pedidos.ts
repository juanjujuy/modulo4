import { Router, type NextFunction, type Request, type Response } from 'express';
import { crearPedido } from '../datos/pedidos.js';
import { existeCooperativa, type ItemSolicitudStock } from '../datos/productos.js';
import { requiereRol } from '../middlewares/autenticacion.js';

export const rutasPedidos = Router();

type ManejadorAsync = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function envolverAsync(manejador: ManejadorAsync) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void manejador(req, res, next).catch(next);
  };
}

interface CuerpoCrearPedidoValido {
  cooperativaId: number;
  items: ItemSolicitudStock[];
}

type ResultadoValidacionPedido =
  | { valido: true; datos: CuerpoCrearPedidoValido }
  | { valido: false; error: string };

function validarCuerpoCrearPedido(cuerpo: unknown): ResultadoValidacionPedido {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    return { valido: false, error: 'Cuerpo de solicitud inválido' };
  }

  const datos = cuerpo as Record<string, unknown>;

  if (
    typeof datos.cooperativaId !== 'number' ||
    !Number.isInteger(datos.cooperativaId) ||
    datos.cooperativaId < 1
  ) {
    return { valido: false, error: 'cooperativaId inválido' };
  }

  if (!Array.isArray(datos.items) || datos.items.length === 0) {
    return { valido: false, error: 'Debe incluir al menos un ítem en el pedido' };
  }

  const idsVistos = new Set<number>();
  const itemsValidos: ItemSolicitudStock[] = [];

  for (const item of datos.items) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { valido: false, error: 'Ítem de pedido inválido' };
    }

    const registro = item as Record<string, unknown>;

    if (
      typeof registro.productoId !== 'number' ||
      !Number.isInteger(registro.productoId) ||
      registro.productoId < 1
    ) {
      return { valido: false, error: 'productoId inválido en el pedido' };
    }

    if (
      typeof registro.cantidad !== 'number' ||
      !Number.isInteger(registro.cantidad) ||
      registro.cantidad < 1
    ) {
      return { valido: false, error: 'cantidad inválida en el pedido' };
    }

    if (idsVistos.has(registro.productoId)) {
      return { valido: false, error: 'No se permiten productos duplicados en el mismo pedido' };
    }

    idsVistos.add(registro.productoId);
    itemsValidos.push({
      productoId: registro.productoId,
      cantidad: registro.cantidad,
    });
  }

  return {
    valido: true,
    datos: {
      cooperativaId: datos.cooperativaId,
      items: itemsValidos,
    },
  };
}

// POST /pedidos: crea un pedido con validación y descuento atómico de stock (solo comprador)
rutasPedidos.post(
  '/pedidos',
  requiereRol('comprador'),
  envolverAsync(async (req, res) => {
    const validacion = validarCuerpoCrearPedido(req.body);
    if (!validacion.valido) {
      res.status(400).json({ error: validacion.error });
      return;
    }

    const { cooperativaId, items } = validacion.datos;
    if (!existeCooperativa(cooperativaId)) {
      res.status(404).json({ error: 'Cooperativa no encontrada' });
      return;
    }

    const resultado = await crearPedido(cooperativaId, items);
    if (!resultado.ok) {
      if (resultado.motivo === 'producto_no_encontrado') {
        res.status(404).json({ error: 'Producto no encontrado' });
        return;
      }
      if (resultado.motivo === 'cooperativa_distinta') {
        res.status(400).json({
          error: 'Todos los productos deben pertenecer a la cooperativa del pedido',
        });
        return;
      }
      res.status(409).json({ error: 'Stock insuficiente para el producto solicitado' });
      return;
    }

    res.status(201).json(resultado.pedido);
  }),
);
