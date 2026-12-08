import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  cambiarEstadoPedido,
  crearPedido,
  esEstadoPedido,
  type EstadoPedido,
  pedidosDeCooperativa,
} from '../datos/pedidos.js';
import { existeCooperativa, type ItemSolicitudStock } from '../datos/productos.js';
import { requiereRol } from '../middlewares/autenticacion.js';

export const rutasPedidos = Router();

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

function extraerEstadoDeCuerpo(cuerpo: unknown): EstadoPedido | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    return null;
  }
  const datos = cuerpo as Record<string, unknown>;
  return esEstadoPedido(datos.estado) ? datos.estado : null;
}

// GET /pedidos?estado=recibido: lista los pedidos de la cooperativa autenticada ordenados por creadoEn desc
rutasPedidos.get(
  '/pedidos',
  requiereRol('cooperativa'),
  envolverAsync(async (req, res) => {
    const cooperativaAutenticadaId = req.sesion?.cooperativaId ?? null;
    if (cooperativaAutenticadaId === null) {
      res.status(401).json({ error: 'Autenticación requerida' });
      return;
    }

    let estadoFiltro: EstadoPedido | undefined;
    if (req.query.estado !== undefined) {
      if (typeof req.query.estado !== 'string' || !esEstadoPedido(req.query.estado)) {
        res.status(400).json({ error: 'Estado de pedido inválido' });
        return;
      }
      estadoFiltro = req.query.estado;
    }

    const pedidos = await pedidosDeCooperativa(cooperativaAutenticadaId, estadoFiltro);
    res.status(200).json(pedidos);
  }),
);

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

// PATCH /pedidos/:id/estado: avanza el estado de un pedido propio (recibido -> preparado -> entregado)
rutasPedidos.patch(
  '/pedidos/:id/estado',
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

    const nuevoEstado = extraerEstadoDeCuerpo(req.body);
    if (nuevoEstado === null) {
      res.status(400).json({ error: 'Estado de pedido inválido' });
      return;
    }

    const resultado = await cambiarEstadoPedido(id, cooperativaAutenticadaId, nuevoEstado);
    if (!resultado.ok) {
      if (resultado.motivo === 'pedido_no_encontrado') {
        res.status(404).json({ error: 'Pedido no encontrado' });
        return;
      }
      res.status(409).json({ error: 'Transición de estado no permitida' });
      return;
    }

    res.status(200).json(resultado.pedido);
  }),
);
