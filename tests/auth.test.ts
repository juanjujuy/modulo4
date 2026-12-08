import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { reiniciarUsuarios, type UsuarioPublico } from '../src/datos/usuarios.js';
import { requiereRol } from '../src/middlewares/autenticacion.js';

beforeEach(() => {
  reiniciarUsuarios();
});

describe('POST /auth/login', () => {
  it('autentica a una cooperativa (200) sin exponer la clave', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'coop1@feriaandina.ar', clave: 'feria2026' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      usuario: {
        id: 1,
        nombre: 'Manos de la Quebrada',
        email: 'coop1@feriaandina.ar',
        rol: 'cooperativa',
        cooperativaId: 1,
      },
    });
    expect(res.body.usuario).not.toHaveProperty('clave');
  });

  it('autentica a cooperativa 2 (200) con cooperativaId 2 y sin clave', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'coop2@feriaandina.ar', clave: 'feria2026' });

    expect(res.status).toBe(200);
    const usuario = res.body.usuario as UsuarioPublico;
    expect(usuario.rol).toBe('cooperativa');
    expect(usuario.cooperativaId).toBe(2);
    expect(usuario.nombre).toBe('Sabores de los Valles');
    expect(res.body.usuario).not.toHaveProperty('clave');
  });

  it('autentica a un comprador (200) con cooperativaId null y sin clave', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'comprador@feriaandina.ar', clave: 'feria2026' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      usuario: {
        id: 3,
        nombre: 'Comprador Demo',
        email: 'comprador@feriaandina.ar',
        rol: 'comprador',
        cooperativaId: null,
      },
    });
    expect(res.body.usuario).not.toHaveProperty('clave');
  });

  it('devuelve 400 ante campos faltantes, vacíos o no string', async () => {
    const casosInvalidos = [
      {},
      { email: 'coop1@feriaandina.ar' },
      { clave: 'feria2026' },
      { email: '', clave: 'feria2026' },
      { email: '   ', clave: 'feria2026' },
      { email: 'coop1@feriaandina.ar', clave: '' },
      { email: 'coop1@feriaandina.ar', clave: '   ' },
      { email: 123, clave: 'feria2026' },
      { email: 'coop1@feriaandina.ar', clave: null },
    ];

    for (const payload of casosInvalidos) {
      const res = await request(app).post('/auth/login').send(payload);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'El email y la clave son obligatorios' });
    }
  });

  it('devuelve 401 ante contraseña incorrecta o email inexistente', async () => {
    const claveIncorrecta = await request(app)
      .post('/auth/login')
      .send({ email: 'coop1@feriaandina.ar', clave: 'incorrecta' });
    expect(claveIncorrecta.status).toBe(401);
    expect(claveIncorrecta.body).toEqual({ error: 'Credenciales inválidas' });

    const emailInexistente = await request(app)
      .post('/auth/login')
      .send({ email: 'nadie@feriaandina.ar', clave: 'feria2026' });
    expect(emailInexistente.status).toBe(401);
    expect(emailInexistente.body).toEqual({ error: 'Credenciales inválidas' });
  });
});

describe('middleware requiereRol', () => {
  const appPrueba = express();
  appPrueba.get('/solo-comprador', requiereRol('comprador'), (req, res) => {
    res.json({ sesion: req.sesion });
  });
  appPrueba.get('/solo-cooperativa', requiereRol('cooperativa'), (req, res) => {
    res.json({ sesion: req.sesion });
  });

  it('valida rol comprador: 401 sin rol, 403 si es cooperativa, 200 si es comprador', async () => {
    const sinRol = await request(appPrueba).get('/solo-comprador');
    expect(sinRol.status).toBe(401);
    expect(sinRol.body).toEqual({ error: 'Autenticación requerida' });

    const rolEquivocado = await request(appPrueba)
      .get('/solo-comprador')
      .set('x-usuario-rol', 'cooperativa');
    expect(rolEquivocado.status).toBe(403);
    expect(rolEquivocado.body).toEqual({ error: 'Permisos insuficientes para este recurso' });

    const ok = await request(appPrueba)
      .get('/solo-comprador')
      .set('x-usuario-rol', 'comprador');
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ sesion: { rol: 'comprador', cooperativaId: null } });
  });

  it('evalúa rol antes que x-cooperativa-id y valida cooperativa existente', async () => {
    const compradorSinCoop = await request(appPrueba)
      .get('/solo-cooperativa')
      .set('x-usuario-rol', 'comprador');
    expect(compradorSinCoop.status).toBe(403);
    expect(compradorSinCoop.body).toEqual({ error: 'Permisos insuficientes para este recurso' });

    const coopInvalida = await request(appPrueba)
      .get('/solo-cooperativa')
      .set('x-usuario-rol', 'cooperativa')
      .set('x-cooperativa-id', '99');
    expect(coopInvalida.status).toBe(401);
    expect(coopInvalida.body).toEqual({ error: 'Autenticación requerida' });

    const ok = await request(appPrueba)
      .get('/solo-cooperativa')
      .set('x-usuario-rol', 'cooperativa')
      .set('x-cooperativa-id', '1');
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ sesion: { rol: 'cooperativa', cooperativaId: 1 } });
  });
});
