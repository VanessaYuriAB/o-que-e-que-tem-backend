// Supertest
import supertest from 'supertest';

// Resend
import { expect, jest } from '@jest/globals';

jest.unstable_mockModule(
  '../../../src/shared/services/email.service.js',
  () => ({
    default: jest.fn(),
  }),
);

const { default: sendEmail } =
  await import('../../../src/shared/services/email.service.js');

// Express test service
const { default: app } = await import('../../../src/app.js');

// Utils
import UserModel from '../../../src/modules/users/user.model.js';
import MessageModel from '../../../src/modules/contact/message.model.js';
import jwt from 'jsonwebtoken';
import env from '../../../src/config/env.js';
import errorsMessages from '../../../src/shared/utils/errorsMessages.js';

//Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de busca de mensagens não respondidas (admin)
// requisição HTTP >   celebrateForAccessToken > accessMiddleware > roleMiddleware('admin') > getMsgsToReply

describe('Get Msgs To Reply Flow > GET "/admin/messages"', () => {
  // --------------------------------------------------------------------------
  // Seed
  // Cadastro de usuário + atualização cadastral + login + accessToken (admin)
  // Cadastro de mensagens (user)
  // --------------------------------------------------------------------------

  let cookies;
  let register;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  beforeEach(async () => {
    // ------
    // ADMIN
    // ------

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

    // -----
    // MSGS
    // -----

    // Jest mock de sucesso
    sendEmail.mockResolvedValue({
      id: 'abc123',
    });

    await request.post('/messages').send({
      userName: 'Nome do usuário1',
      email: 'usuario1@email.com',
      whatsapp: '(11) 98765-4321',
      message: 'Olá! Fazendo teste1 para busca de mensagens.',
      method: 'whatsapp',
    });

    await request.post('/messages').send({
      userName: 'Nome do usuário2',
      email: 'usuario2@email.com',
      whatsapp: '(11) 99999-9999',
      message: 'Olá! Fazendo teste2 para busca de mensagens.',
      method: 'email',
    });

    await MessageModel.create({
      userName: 'Usuário da msg respondida',
      email: 'msgrespondida@email.com',
      whatsapp: '(11) 97979-7979',
      message: 'Olá! Fazendo teste3 para busca de mensagens.',
      method: 'email',
      status: true,
      responseAt: yesterday,
      response: 'Esta não deve aparecer no resultado do GET.',
    });
  });

  // Limpeza do mock
  afterEach(() => {
    jest.resetAllMocks(); // remove a implementação mockada
  });

  // -------
  // Válido
  // -------

  // 1
  it('Retorna somente as duas mensagens não respondidas do seed, em ordem crescente', async () => {
    const res = await request.get('/admin/messages').set('Cookie', cookies);

    expect(res.type).toMatch(/json/);
    expect(res.statusCode).toBe(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);

    const statusMsgs = res.body.map((msg) => msg.status);

    expect(statusMsgs.length).toBe(2);
    expect(statusMsgs[0]).toBe(false);
    expect(statusMsgs[1]).toBe(false);
    expect(statusMsgs).not.toContain(true);

    expect(new Date(res.body[0].createdAt).getTime()).toBeLessThanOrEqual(
      new Date(res.body[1].createdAt).getTime(),
    );
  });

  // ------------------------
  // celebrateForAccessToken
  // ------------------------

  // 2
  it('Exige accessToken', async () => {
    const error = await request.get('/admin/messages');

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(400);

    expect(error.body).toMatchObject({
      message: expect.stringMatching('Validation failed'),
    });
  });

  // 3
  it('accessToken fora do padrão JWT', async () => {
    const error = await request
      .get('/admin/messages')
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

  // 4
  it('accessToken expirado', async () => {
    const expiredToken = jwt.sign(
      { _id: '123', role: 'admin' },
      env.JWT_SECRET,
      { expiresIn: '-1s' }, // token é gerado já expirado
    );

    const error = await request
      .get('/admin/messages')
      .set('Cookie', `accessToken=${expiredToken}`);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(401);

    expect(error.body.message).toBe(
      `${errorsMessages.unauthorized} Erro na autenticação do usuário: accessToken inválido.`,
    );
  });

  // 5
  it('accessToken assinado com chave inválida', async () => {
    const invalidToken = jwt.sign(
      { _id: '123', role: 'admin' },
      'chave-errada',
      {
        expiresIn: '15m',
      },
    );

    const error = await request
      .get('/admin/messages')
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

  // 6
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
    const error = await request.get('/admin/messages').set('Cookie', cookies);

    expect(error.type).toMatch(/json/);
    expect(error.statusCode).toBe(403);

    expect(error.body.message).toBe(
      `${errorsMessages.forbidden} Acesso negado.`,
    );
  });

  // -----------------------------------------
  // getMsgsToReply (sem msgs para responder)
  // -----------------------------------------

  // 7
  it('Retorna array vazio quando não existem mensagens pendentes', async () => {
    await MessageModel.updateMany(
      {},
      {
        status: true,
        response: 'Respondida',
        responseAt: new Date(),
      },
    );

    const res = await request.get('/admin/messages').set('Cookie', cookies);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual([]);
  });
});
