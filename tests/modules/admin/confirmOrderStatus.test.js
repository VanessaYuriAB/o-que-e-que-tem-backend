// Supertest
import supertest from 'supertest';
// Express test service
import app from '../../../src/app.js';
// Utils
import jwt from 'jsonwebtoken';
import env from '../../../src/config/env.js';
import errorsMessages from '../../../src/shared/utils/errorsMessages.js';
import OrderModel from '../../../src/modules/orders/order.model.js';
import SubscriptionOrderModel from '../../../src/modules/subscriptions/subscription-order.model.js';
import UserModel from '../../../src/modules/users/user.model.js';

// Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de confirmação de entrega de pedidos (avulsos e de assinatura)
// requisição HTTP > celebrateForAccessToken > accessMiddleware > roleMiddleware('admin') > celebrateForConfirmOrderStatus > confirmOrderStatus

describe('Confirm Order Status Flow > PATCH "/admin/status/all-orders/:orderId?n=numero-do-pedido"', () => {
  // -------------------------------------------------------------------
  // Seed
  // Cadastro de usuário + atualização cadastral + login + accessToken
  // + cadastro de assinatura + pedido de assinatura + pedido avulso
  // -------------------------------------------------------------------

  let cookies;
  let orderSeed;
  let subscriptionOrderSeed;
  let register;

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
        daysOn: ['seg', 'ter', 'qua', 'qui', 'sex'],
        schedules: {
          seg: '18:20',
          ter: '18:20',
          qua: '18:20',
          qui: '18:20',
          sex: '18:20',
        },
        method: 'drive-thru',

        pay: 'credito',
      });

    subscriptionOrderSeed = await request
      .post('/subscriptions/orders')
      .set('Cookie', cookies)
      .send({
        meal: 'sopa',
        method: 'drive-thru',

        day: '2026-12-02T00:00:00.000Z',
        time: '18:20',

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

    orderSeed = await request.post('/orders').send({
      meal: 'pate',
      method: 'drive-thru',
      payment: 'credito',

      customerSnapshot: {
        userName: 'Fulano',
        email: 'fulano@gmail.com',
        tel: '(11) 99999-9999',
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

      obs: 'Paralela à avenida.',
    });
  });

  // --------
  // Válidos
  // --------

  // 1
  it('Confirmação de entrega de pedido avulso bem sucedida', async () => {
    // Teste
    const res = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}`,
      )
      .set('Cookie', cookies);

    expect(res.statusCode).toBe(204);
    expect(res.body).toEqual({});

    // Persistência
    const order = await OrderModel.findById(orderSeed.body._id);

    expect(order.orderNumber).toBe(orderSeed.body.orderNumber);
    expect(order.status).toBe('entregue');
  });

  // 2
  it('Confirmação de entrega de pedido de assinatura bem sucedida', async () => {
    // Teste
    const res = await request
      .patch(
        `/admin/status/all-orders/${subscriptionOrderSeed.body._id}?n=${subscriptionOrderSeed.body.orderNumber}`,
      )
      .set('Cookie', cookies);

    expect(res.statusCode).toBe(204);
    expect(res.body).toEqual({});

    // Persistência
    const subscriptionOrder = await SubscriptionOrderModel.findById(
      subscriptionOrderSeed.body._id,
    );

    expect(subscriptionOrder.orderNumber).toBe(
      subscriptionOrderSeed.body.orderNumber,
    );
    expect(subscriptionOrder.status).toBe('entregue');
  });

  // ------------------------
  // celebrateForAccessToken
  // ------------------------

  // 3
  it('Exige accessToken', async () => {
    const error = await request.patch(
      `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}`,
    );

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 4
  it('accessToken fora do padrão JWT', async () => {
    const error = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}`,
      )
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
      { _id: '123', role: 'user' },
      env.JWT_SECRET,
      { expiresIn: '-1s' }, // token é gerado já expirado
    );

    const error = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}`,
      )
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
      { _id: '123', role: 'user' },
      'chave-errada',
      {
        expiresIn: '15m',
      },
    );

    const error = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}`,
      )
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
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}`,
      )
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(403);

    expect(error.body.message).toBe(
      `${errorsMessages.forbidden} Acesso negado.`,
    );
  });

  // -------------------------------
  // celebrateForConfirmOrderStatus
  // -------------------------------

  // 8
  it('Bloqueia orderId inválido', async () => {
    const invalidOrderId = '2'.repeat(23);

    const error = await request
      .patch(
        `/admin/status/all-orders/${invalidOrderId}?n=${orderSeed.body.orderNumber}`,
      )
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 9
  it('Exige orderNumber (query n)', async () => {
    const error = await request
      .patch(`/admin/status/all-orders/${orderSeed.body._id}`)
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 10
  it('Bloqueia orderNumber com menos de 12 dígitos', async () => {
    const invalidOrderNumber = orderSeed.body.orderNumber.slice(0, -1);

    const error = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${invalidOrderNumber}`,
      )
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 11
  it('Bloqueia orderNumber com mais de 13 dígitos', async () => {
    const invalidOrderNumber = `S${orderSeed.body.orderNumber}9`;

    const error = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${invalidOrderNumber}`,
      )
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 12
  it('Bloqueia campos desconhecidos pelo validador do endpoint', async () => {
    const unknownQuery = '400';

    const error = await request
      .patch(
        `/admin/status/all-orders/${orderSeed.body._id}?n=${orderSeed.body.orderNumber}&unknown=${unknownQuery}`,
      )
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // --------------------
  // NotFoundError (404)
  // --------------------

  // 13
  it('orderId não encontrado (404)', async () => {
    const invalidOrderId = '2'.repeat(24);

    const error = await request
      .patch(
        `/admin/status/all-orders/${invalidOrderId}?n=${orderSeed.body.orderNumber}`,
      )
      .set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(404);

    expect(error.body.message).toBe(
      `${errorsMessages.notFound} Erro ao confirmar entrega de pedido avulso: não existe pedido com id ${invalidOrderId} e número ${orderSeed.body.orderNumber} (Recurso não encontrado).`,
    );
  });
});
