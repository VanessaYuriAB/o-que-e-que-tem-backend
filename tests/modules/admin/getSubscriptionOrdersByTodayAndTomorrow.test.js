// Supertest
import supertest from 'supertest';
// Express test service
import app from '../../../src/app.js';
// Utils
import UserModel from '../../../src/modules/users/user.model.js';
import SubscriptionOrderModel from '../../../src/modules/subscriptions/subscription-order.model.js';
import jwt from 'jsonwebtoken';
import env from '../../../src/config/env.js';
import errorsMessages from '../../../src/shared/utils/errorsMessages.js';
import SubscriptionModel from '../../../src/modules/subscriptions/subscription.model.js';

// Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de busca de pedidos de assinatura da data atual e data seguinte
// requisição HTTP > celebrateForAccessToken > accessMiddleware > roleMiddleware('admin') > celebrateForTodayAndTomorrowSubscriptionOrders > getSubscriptionOrdersByTodayAndTomorrow

describe('Get Subscription Orders By Today And Tomorrow Flow > GET "/admin/subscriptions/orders/:todayString"', () => {
  // -------------------------------------------------------------------
  // Seed
  // Cadastro de usuário + atualização cadastral + login + accessToken
  // + cadastro de assinatura + cadastro de pedidos
  // -------------------------------------------------------------------

  let cookies;
  let register;

  let subscriptionOrder2;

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

    await request
      .post('/subscriptions')
      .set('Cookie', cookies)
      .send({
        howLong: 'twelve',
        daysOn: ['seg', 'qua', 'sex'],
        schedules: {
          seg: '12:45',
          qua: '12:45',
          sex: '18:20',
        },
        method: 'drive-thru',

        pay: 'credito',
      });

    // Pedido 1
    await request
      .post('/subscriptions/orders')
      .set('Cookie', cookies)
      .send({
        meal: 'sopa',
        method: 'drive-thru',

        day: '2026-12-02T00:00:00.000Z',
        time: '12:45',

        customerSnapshot: {
          userName: register.body.userName,
          email: register.body.email,
          tel: register.body.tel,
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
    subscriptionOrder2 = await request
      .post('/subscriptions/orders')
      .set('Cookie', cookies)
      .send({
        meal: 'pate',
        method: 'drive-thru',

        day: '2026-12-04T00:00:00.000Z',
        time: '18:20',

        customerSnapshot: {
          userName: register.body.userName,
          email: register.body.email,
          tel: register.body.tel,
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
  });

  // --------
  // Válidos
  // --------

  // 1
  it('Deve retornar o pedido para 02/12 (seed), buscando com todayString para 01/12/26', async () => {
    const todayString = '2026-12-01';

    const res = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
  });

  // 2
  it('Deve retornar o pedido para 04/12 (seed), buscando com todayString para 03/12/26', async () => {
    const todayString = '2026-12-03';

    const res = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
  });

  // 3
  it('Deve retornar o pedido para 04/12 (seed) + o pedido seed do próprio teste, buscando com todayString para 03/12/26', async () => {
    const todayString = '2026-12-03';

    // Seed
    const userSeed = await UserModel.create({
      userName: 'Usuário para seed',
      email: 'usuarioparaseed@email.com',
      tel: '(11) 99999-9999',
      password: '1234abcd',
      role: 'user',
      subscription: false,
    });

    const subscriptionSeed = await SubscriptionModel.create({
      owner: userSeed._id,
      howLong: 'two',
      daysOn: ['ter', 'qui'],
      schedules: {
        ter: '17:20',
        qui: '17:20',
      },
      method: 'drive-thru',
      pay: 'pix',
    });

    userSeed.subscription = true;
    userSeed.subscriptionDetails = subscriptionSeed._id;
    await userSeed.save();

    await SubscriptionOrderModel.create({
      owner: userSeed._id,

      orderNumber: 'S202611301343',

      meal: 'creme',
      method: subscriptionSeed.method,

      day: '2026-12-03T00:00:00.000Z',
      time: subscriptionSeed.schedules.get('qui'), // o campo é um Map

      customerSnapshot: {
        userName: userSeed.userName,
        email: userSeed.email,
        tel: userSeed.tel,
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

      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    });

    // Teste
    const res = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
  });

  // 4
  it('Deve retornar pedidos em ordem crescente, ordenados, respectivamente, por data e horário', async () => {
    const todayString = '2026-12-03';

    // Seed
    const userSeed = await UserModel.create({
      userName: 'Usuário para seed',
      email: 'usuarioparaseed@email.com',
      tel: '(11) 99999-9999',
      password: '1234abcd',
      role: 'user',
      subscription: false,
    });

    const subscriptionSeed = await SubscriptionModel.create({
      owner: userSeed._id,
      howLong: 'two',
      daysOn: ['ter', 'qui', 'sex'],
      schedules: {
        ter: '17:20',
        qui: '17:20',
        sex: '17:20',
      },
      method: 'drive-thru',
      pay: 'pix',
    });

    userSeed.subscription = true;
    userSeed.subscriptionDetails = subscriptionSeed._id;
    await userSeed.save();

    const subscriptionOrder3 = await SubscriptionOrderModel.create({
      owner: userSeed._id,

      orderNumber: 'S202611301343',

      meal: 'creme',
      method: subscriptionSeed.method,

      day: '2026-12-04T00:00:00.000Z',
      time: subscriptionSeed.schedules.get('sex'), // o campo é um Map

      customerSnapshot: {
        userName: userSeed.userName,
        email: userSeed.email,
        tel: userSeed.tel,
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

      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    });

    // Teste
    const res = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);

    expect(res.body[0].day).toBe('2026-12-04T00:00:00.000Z');
    expect(res.body[1].day).toBe('2026-12-04T00:00:00.000Z');

    expect(res.body[0].time).toBe('17:20');
    expect(res.body[1].time).toBe('18:20');

    expect(res.body[0].orderNumber).toBe(subscriptionOrder3.orderNumber);
    expect(res.body[1].orderNumber).toBe(subscriptionOrder2.body.orderNumber);
  });

  // ------------------------
  // celebrateForAccessToken
  // ------------------------

  // 5
  it('Exige accessToken', async () => {
    const todayString = '2026-12-03';

    const error = await request.get(
      `/admin/subscriptions/orders/${todayString}`,
    );

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 6
  it('accessToken fora do padrão JWT', async () => {
    const todayString = '2026-12-03';

    const error = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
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

  // 7
  it('accessToken expirado', async () => {
    const todayString = '2026-12-03';

    const expiredToken = jwt.sign(
      { _id: '123', role: 'admin' },
      env.JWT_SECRET,
      { expiresIn: '-1s' }, // token é gerado já expirado
    );

    const error = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
      .set('Cookie', `accessToken=${expiredToken}`);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(401);

    expect(error.body.message).toBe(
      `${errorsMessages.unauthorized} Erro na autenticação do usuário: accessToken inválido.`,
    );
  });

  // 8
  it('accessToken assinado com chave inválida', async () => {
    const todayString = '2026-12-03';

    const invalidToken = jwt.sign(
      { _id: '123', role: 'admin' },
      'chave-errada',
      {
        expiresIn: '15m',
      },
    );

    const error = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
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

  // 9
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
    const todayString = '2026-12-03';

    const error = await request
      .get(`/admin/subscriptions/orders/${todayString}`)
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(403);

    expect(error.body.message).toBe(
      `${errorsMessages.forbidden} Acesso negado.`,
    );
  });

  // --------------------------------------------------------
  // celebrateForTodayAndTomorrowSubscriptionOrders (params)
  // --------------------------------------------------------

  // 10
  it('Bloqueia todayString com formato inválido', async () => {
    const invalidTodayString = '30-11-2026';

    const error = await request
      .get(`/admin/subscriptions/orders/${invalidTodayString}`)
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 11
  it('Bloqueia mês inválido', async () => {
    const error = await request
      .get(`/admin/subscriptions/orders/2026-13-01`)
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });
});
