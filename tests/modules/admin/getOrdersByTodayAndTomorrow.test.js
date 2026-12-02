// Supertest
import supertest from 'supertest';
// Express test service
import app from '../../../src/app.js';
// Utils
import UserModel from '../../../src/modules/users/user.model.js';
import OrderModel from '../../../src/modules/orders/order.model.js';
import jwt from 'jsonwebtoken';
import env from '../../../src/config/env.js';
import errorsMessages from '../../../src/shared/utils/errorsMessages.js';

// Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de busca de pedidos avulsos da data atual e data seguinte
// requisição HTTP > celebrateForAccessToken > accessMiddleware > roleMiddleware('admin') > celebrateForTodayAndTomorrowOrders > getOrdersByTodayAndTomorrow

describe('Get Orders By Today And Tomorrow Flow > GET "/admin/orders/:todayString"', () => {
  // ----------------------------------------------------------------------------------------
  // Seed
  // Cadastro de usuário + atualização cadastral + login + accessToken + cadastro de pedidos
  // + data atual em string
  // ----------------------------------------------------------------------------------------

  let cookies;
  let todayString;
  let register;

  function getLocalDateString(date = new Date()) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
  }

  beforeEach(async () => {
    register = await request.post('/auth/register').send({
      userName: 'Vanessa Yuri A. Brito',
      email: 'emaildavanessayuri@gmail.com',
      confirmEmail: 'emaildavanessayuri@gmail.com',
      tel: '(11) 98950-2164',
      password: 'senha123',
      confirmPassword: 'senha123',
    });

    // Atualiza perfil do usuário para acesso administrativo
    const user = await UserModel.findOne({ email: register.body.email });
    user.role = 'admin';
    await user.save();

    const login = await request.post('/auth/login').send({
      email: register.body.email,
      tel: register.body.tel,
      password: 'senha123',
    });

    cookies = login.headers['set-cookie'];

    // Pedido 1
    await request.post('/orders').send({
      meal: 'sopa',
      method: 'drive-thru',
      payment: 'credito',

      customerSnapshot: {
        userName: 'Vanessa Yuri A. Brito',
        email: 'emaildavanessayuri@gmail.com',
        tel: '(11) 98950-2164',
      },

      itemsSnapshot: [
        {
          _id: '6ae9229e9ce3cad3dcc9ba13',
          productName: 'Abóbora',
          category: 'verduras-legumes',
          partnerName: 'Mercado 1',
        },
        {
          _id: '6ae9229e9ce3cad3dcc9ba14',
          productName: 'Espinafre',
          category: 'verduras-legumes',
          partnerName: 'Mercado 2',
        },
      ],

      obs: 'Próximo à estação de metrô.',
    });

    // Pedido 2
    await request.post('/orders').send({
      meal: 'pate',
      method: 'drive-thru',
      payment: 'pix',

      customerSnapshot: {
        userName: 'Vanessa Yuri A. Brito',
        email: 'emaildavanessayuri@gmail.com',
        tel: '(11) 98950-2164',
      },

      itemsSnapshot: [
        {
          _id: '6ae9229e9ce3cad3dcc9ba16',
          productName: 'Mandioca',
          category: 'carboidratos',
          partnerName: 'Mercado 1',
        },
        {
          _id: '6ae9229e9ce3cad3dcc9ba1c',
          productName: 'Linhaça',
          category: 'leguminosas-oleaginosas',
          partnerName: 'Mercado 3',
        },
      ],

      obs: 'Próximo à estação de metrô.',
    });

    todayString = getLocalDateString();
  });

  // --------
  // Válidos
  // --------

  // 1
  it('Deve retornar os dois pedidos (seed) de hoje', async () => {
    const res = await request
      .get(`/admin/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
  });

  // 2
  it('Deve retornar os dois pedidos (seed) de hoje + o de amanhã ordenados cronologicamente', async () => {
    // Seed de amanhã
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    await OrderModel.create({
      orderNumber: '202611300030',

      meal: 'creme',
      method: 'drive-thru',
      payment: 'debito',
      amount: 30,

      customerSnapshot: {
        userName: 'Vanessa Yuri A. Brito',
        email: 'emaildavanessayuri@gmail.com',
        tel: '(11) 98950-2164',
      },

      itemsSnapshot: [
        {
          _id: '6ae9229e9ce3cad3dcc9ba1a',
          productName: 'Feijão preto',
          category: 'leguminosas-oleaginosas',
          partnerName: 'Mercado 2',
        },
      ],

      obs: 'Próximo à estação de metrô.',

      createdAt: tomorrow,
      updatedAt: tomorrow,
    });

    // Teste
    const res = await request
      .get(`/admin/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(3);

    expect(new Date(res.body[0].createdAt).getTime()).toBeLessThanOrEqual(
      new Date(res.body[1].createdAt).getTime(),
    );

    expect(new Date(res.body[1].createdAt).getTime()).toBeLessThanOrEqual(
      new Date(res.body[2].createdAt).getTime(),
    );
  });

  // ------------------------
  // celebrateForAccessToken
  // ------------------------

  // 3
  it('Exige accessToken', async () => {
    const error = await request.get(`/admin/orders/${todayString}`);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 4
  it('accessToken fora do padrão JWT', async () => {
    const error = await request
      .get(`/admin/orders/${todayString}`)
      .set('Cookie', 'accessToken=token-invalido');

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // -----------------
  // accessMiddleware
  // -----------------

  // 5
  it('accessToken expirado', async () => {
    const expiredToken = jwt.sign(
      { _id: '123', role: 'admin' },
      env.JWT_SECRET,
      { expiresIn: '-1s' }, // token é gerado já expirado
    );

    const error = await request
      .get(`/admin/orders/${todayString}`)
      .set('Cookie', `accessToken=${expiredToken}`);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(401);

    expect(error.body.message).toBe(
      `${errorsMessages.unauthorized} Erro na autenticação do usuário: accessToken inválido.`,
    );
  });

  // 6
  it('accessToken assinado com chave inválida', async () => {
    const invalidToken = jwt.sign(
      { _id: '123', role: 'admin' },
      'chave-errada',
      {
        expiresIn: '15m',
      },
    );

    const error = await request
      .get(`/admin/orders/${todayString}`)
      .set('Cookie', `accessToken=${invalidToken}`);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(401);

    expect(error.body.message).toBe(
      `${errorsMessages.unauthorized} Erro na autenticação do usuário: accessToken inválido.`,
    );
  });

  // ------------------------
  // roleMiddleware('admin')
  // ------------------------

  // 7
  it('Bloqueia role "user" com Forbidden (403)', async () => {
    // Atualiza perfil do usuário seed, para acesso de usuário
    const user = await UserModel.findOne({ email: register.body.email });
    user.role = 'user';
    await user.save();

    // Loga novamente e seta cookies JWT
    const login = await request.post('/auth/login').send({
      email: register.body.email,
      tel: register.body.tel,
      password: 'senha123',
    });

    cookies = login.headers['set-cookie'];

    // Teste
    const error = await request
      .get(`/admin/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(403);

    expect(error.body.message).toBe(
      `${errorsMessages.forbidden} Acesso negado.`,
    );
  });

  // --------------------------------------------
  // celebrateForTodayAndTomorrowOrders (params)
  // --------------------------------------------

  // 8
  it('Bloqueia todayString com formato inválido', async () => {
    const invalidTodayString = '29-11-2026';

    const error = await request
      .get(`/admin/orders/${invalidTodayString}`)
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 9
  it('Bloqueia mês inválido', async () => {
    const error = await request
      .get('/admin/orders/2026-13-01')
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });
});
