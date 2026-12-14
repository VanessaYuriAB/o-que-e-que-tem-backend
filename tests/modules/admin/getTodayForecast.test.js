// Supertest
import supertest from 'supertest';
// Express test service
import app from '../../../src/app.js';
// Utils
import WeatherModel from '../../../src/modules/weather/weather.model.js';

// Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de busca de previsão de tempo
// requisição HTTP > getTodayForecast > Service (requestToOpenMeteo)

describe('Get Today Forecast Flow > GET "/weather"', () => {
  // --------
  // Válidos
  // --------

  // 1
  it('Deve criar uma previsão quando não existir uma previsão para hoje', async () => {
    // Teste
    const res = await request.get('/weather');

    expect(res.type).toMatch(/json/);
    expect(res.status).toBe(200);

    expect(res.body).toMatchObject({
      _id: expect.stringMatching(/^[0-9a-fA-F]{24}$/), // formato de ObjectId do Mongo DB
      code: expect.any(Number),
      current: expect.any(Number),
      maximum: expect.any(Number),
      minimum: expect.any(Number),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      __v: expect.any(Number),
      description: expect.any(String),
    });

    // Persistência
    const forecast = await WeatherModel.findOne();

    expect(forecast).not.toBeNull();
    expect(forecast.code).toBe(res.body.code);
    expect(forecast.maximum).toBe(res.body.maximum);
    expect(forecast.minimum).toBe(res.body.minimum);
  });

  // 2
  it('Deve retornar a previsão existente quando já houver uma previsão para hoje, com a descrição correspondente ao código meteorológico', async () => {
    // Seed
    await WeatherModel.create({
      code: 0,
      maximum: 30,
      minimum: 20,
    });

    // Teste
    const res = await request.get('/weather');

    expect(res.type).toMatch(/json/);
    expect(res.status).toBe(200);

    expect(res.body).toMatchObject({
      _id: expect.stringMatching(/^[0-9a-fA-F]{24}$/), // formato de ObjectId do Mongo DB
      code: 0,
      current: expect.any(Number),
      maximum: 30,
      minimum: 20,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      __v: expect.any(Number),
      description: '☀️ Céu limpo',
    });
  });
});
