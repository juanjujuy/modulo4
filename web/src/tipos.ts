// Tipos espejo de docs/openapi.yaml (rama feat/backend-mvp).

export type RolUsuario = 'cooperativa' | 'comprador';

export type EstadoPedido = 'recibido' | 'preparado' | 'entregado';

export interface UsuarioPublico {
  id: number;
  nombre: string;
  email: string;
  rol: RolUsuario;
  cooperativaId: number | null;
}

export interface CredencialesLogin {
  email: string;
  clave: string;
}

export interface RespuestaLogin {
  usuario: UsuarioPublico;
}

export interface Producto {
  id: number;
  cooperativaId: number;
  nombre: string;
  precio: number;
  stock: number;
  categoria?: string;
}

export interface DatosProducto {
  nombre: string;
  precio: number;
  stock: number;
  categoria?: string;
}

export interface ItemSolicitudPedido {
  productoId: number;
  cantidad: number;
}

export interface DatosCrearPedido {
  cooperativaId: number;
  items: ItemSolicitudPedido[];
}

export interface ItemPedido {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface Pedido {
  id: number;
  cooperativaId: number;
  estado: EstadoPedido;
  items: ItemPedido[];
  total: number;
  creadoEn: string;
  actualizadoEn: string;
}

export interface ResumenVentas {
  totalPedidos: number;
  totalUnidades: number;
  montoTotal: number;
}

export interface VentaPorProducto {
  productoId: number;
  nombre: string;
  unidadesVendidas: number;
  montoTotal: number;
}

export interface VentaPorMes {
  mes: string;
  cantidadPedidos: number;
  unidadesVendidas: number;
  montoTotal: number;
}

export interface PanelVentas {
  cooperativaId: number;
  resumen: ResumenVentas;
  porProducto: VentaPorProducto[];
  porMes: VentaPorMes[];
}
