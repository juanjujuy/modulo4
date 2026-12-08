import path from 'node:path';
import {
  type AlmacenJson,
  crearAlmacenJson,
  obtenerDirectorioDatos,
} from './persistenciaJson.js';

export type RolUsuario = 'cooperativa' | 'comprador';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  clave: string;
  rol: RolUsuario;
  cooperativaId: number | null;
}

export type UsuarioPublico = Omit<Usuario, 'clave'>;

export interface OpcionesPersistenciaUsuarios {
  rutaArchivo?: string;
  soloMemoria?: boolean;
}

const USUARIOS_INICIALES: readonly Usuario[] = [
  {
    id: 1,
    nombre: 'Manos de la Quebrada',
    email: 'coop1@feriaandina.ar',
    clave: 'feria2026',
    rol: 'cooperativa',
    cooperativaId: 1,
  },
  {
    id: 2,
    nombre: 'Sabores de los Valles',
    email: 'coop2@feriaandina.ar',
    clave: 'feria2026',
    rol: 'cooperativa',
    cooperativaId: 2,
  },
  {
    id: 3,
    nombre: 'Comprador Demo',
    email: 'comprador@feriaandina.ar',
    clave: 'feria2026',
    rol: 'comprador',
    cooperativaId: null,
  },
];

function esEntornoPruebas(): boolean {
  return process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
}

function clonarUsuariosIniciales(): Usuario[] {
  return USUARIOS_INICIALES.map((usuario) => ({ ...usuario }));
}

function crearAlmacenUsuarios(opciones: OpcionesPersistenciaUsuarios = {}): AlmacenJson<Usuario[]> {
  return crearAlmacenJson<Usuario[]>({
    rutaArchivo: opciones.rutaArchivo ?? path.join(obtenerDirectorioDatos(), 'usuarios.json'),
    valorInicial: clonarUsuariosIniciales,
    soloMemoria: opciones.soloMemoria ?? esEntornoPruebas(),
  });
}

let almacenUsuarios: AlmacenJson<Usuario[]> = crearAlmacenUsuarios();

export function configurarAlmacenUsuarios(opciones: OpcionesPersistenciaUsuarios): void {
  almacenUsuarios = crearAlmacenUsuarios(opciones);
}

export function reiniciarUsuarios(opciones?: OpcionesPersistenciaUsuarios): void {
  almacenUsuarios = crearAlmacenUsuarios(opciones ?? { soloMemoria: esEntornoPruebas() });
}

export function aUsuarioPublico(usuario: Usuario): UsuarioPublico {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    cooperativaId: usuario.cooperativaId,
  };
}

export async function autenticarUsuario(
  email: string,
  clave: string,
): Promise<UsuarioPublico | null> {
  const emailNormalizado = email.trim().toLowerCase();
  const usuarios = await almacenUsuarios.leer();
  const encontrado = usuarios.find(
    (u) => u.email.toLowerCase() === emailNormalizado && u.clave === clave,
  );
  return encontrado ? aUsuarioPublico(encontrado) : null;
}
