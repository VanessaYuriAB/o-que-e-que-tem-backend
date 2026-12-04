// Supertest
import supertest from 'supertest';
// Express test service
import app from '../../../src/app.js';
// Utils
import UserModel from '../../../src/modules/users/user.model.js';
import ProductModel from '../../../src/modules/menu/product.model.js';
import jwt from 'jsonwebtoken';
import env from '../../../src/config/env.js';
import errorsMessages from '../../../src/shared/utils/errorsMessages.js';

// Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de busca de menu administrativo (cardápio)
// requisição HTTP > celebrateForAccessToken > accessMiddleware > roleMiddleware('admin') > getAllProducts

describe('Get Admin Menu Flow > GET "/admin/menu"', () => {
  // -----------------------------------------------------------------------------------------
  // Seed
  // Cadastro de usuário + atualização cadastral + login + accessToken + cadastro de produtos
  // -----------------------------------------------------------------------------------------

  let cookies;
  let register;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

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

    await ProductModel.insertMany([
      // verduras e legumes
      {
        productName: 'Cenoura',
        category: 'verduras-legumes',
        qtyAvailable: 0, // sem estoque
        partnerName: 'Mercado 3',
        availableUntil: tomorrow,
      },

      // carboidratos
      {
        productName: 'Macarrão integral',
        category: 'carboidratos',
        qtyAvailable: 20,
        partnerName: 'Mercado 3',
        availableUntil: yesterday, // vencido
      },

      // leguminosas e oleaginosas
      {
        productName: 'Linhaça',
        category: 'leguminosas-oleaginosas',
        qtyAvailable: 30,
        partnerName: 'Mercado 3',
        availableUntil: tomorrow,
      },

      // leites e derivados
      {
        productName: 'Leite integral',
        category: 'leites-derivados',
        qtyAvailable: 18,
        partnerName: 'Mercado 3',
        availableUntil: tomorrow,
      },

      // carnes, ovos e peixes
      {
        productName: 'Ovo de codorna',
        category: 'carnes-ovos-peixes',
        qtyAvailable: 60,
        partnerName: 'Mercado 3',
        availableUntil: tomorrow,
      },

      // óleos e gorduras
      {
        productName: 'Manteiga',
        category: 'oleos-gorduras',
        qtyAvailable: 8,
        partnerName: 'Mercado 3',
        availableUntil: tomorrow,
      },

      // açucares e doces
      {
        productName: 'Açúcar mascavo',
        category: 'acucares-doces',
        qtyAvailable: 40,
        partnerName: 'Mercado 1',
        availableUntil: tomorrow,
      },
    ]);
  });

  // --------
  // Válidos
  // --------

  // 1
  it('Deve retornar os 7 produtos do cardápio, inclusive sem estoque e fora do prazo de validade', async () => {
    const res = await request
      .get('/admin/menu')
      .set('Cookie', cookies)
      .expect(200);

    expect(res.body).toHaveProperty('itemsMenu');
    expect(Array.isArray(res.body.itemsMenu)).toBe(true);
    expect(res.body.itemsMenu).toHaveLength(7);

    const productNames = res.body.itemsMenu.map(
      (product) => product.productName,
    );

    expect(productNames).toContain('Cenoura'); // sem estoque
    expect(productNames).toContain('Macarrão integral'); // vencido

    const cenoura = res.body.itemsMenu.find(
      (product) => product.productName === 'Cenoura',
    );

    expect(cenoura.qtyAvailable).toBe(0);

    const macarraoIntegral = res.body.itemsMenu.find(
      (product) => product.productName === 'Macarrão integral',
    );

    expect(new Date(macarraoIntegral.availableUntil).getTime()).toBe(
      yesterday.getTime(),
    );
  });

  // 2
  it('Deve retornar produtos com os campos esperados', async () => {
    const res = await request
      .get('/admin/menu')
      .set('Cookie', cookies)
      .expect(200);

    const [product] = res.body.itemsMenu;

    expect(product).toHaveProperty('_id');
    expect(product).toHaveProperty('productName');
    expect(product).toHaveProperty('category');
    expect(product).toHaveProperty('qtyAvailable');
    expect(product).toHaveProperty('partnerName');
    expect(product).toHaveProperty('availableUntil');

    expect(product).toHaveProperty('createdAt');
    expect(product).toHaveProperty('updatedAt');
  });

  // 3
  it('Deve retornar lista vazia quando não houver produtos', async () => {
    await ProductModel.deleteMany({});

    const res = await request
      .get('/admin/menu')
      .set('Cookie', cookies)
      .expect(200);

    expect(res.body.itemsMenu).toEqual([]);
  });

  // ------------------------
  // celebrateForAccessToken
  // ------------------------

  // 4
  it('Exige accessToken', async () => {
    const error = await request.get('/admin/menu');

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 5
  it('accessToken fora do padrão JWT', async () => {
    const error = await request
      .get('/admin/menu')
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

  // 6
  it('accessToken expirado', async () => {
    const expiredToken = jwt.sign(
      { _id: '123', role: 'admin' },
      env.JWT_SECRET,
      { expiresIn: '-1s' }, // token é gerado já expirado
    );

    const error = await request
      .get('/admin/menu')
      .set('Cookie', `accessToken=${expiredToken}`);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(401);

    expect(error.body.message).toBe(
      `${errorsMessages.unauthorized} Erro na autenticação do usuário: accessToken inválido.`,
    );
  });

  // 7
  it('accessToken assinado com chave inválida', async () => {
    const invalidToken = jwt.sign(
      { _id: '123', role: 'admin' },
      'chave-errada',
      {
        expiresIn: '15m',
      },
    );

    const error = await request
      .get('/admin/menu')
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

  // 8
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
    const error = await request.get('/admin/menu').set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(403);

    expect(error.body.message).toBe(
      `${errorsMessages.forbidden} Acesso negado.`,
    );
  });
});
