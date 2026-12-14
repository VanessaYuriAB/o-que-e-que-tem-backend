// Supertest
import supertest from 'supertest';

// OpenMeteo
import { jest } from '@jest/globals';

jest.unstable_mockModule(
  '../../../src/modules/weather/weather.service.js',
  () => ({
    default: jest.fn(),
  }),
);

const { default: requestToOpenMeteo } =
  await import('../../../src/modules/weather/weather.service.js');

// Express test service
const { default: app } = await import('../../../src/app.js');

// Utils
import WeatherModel from '../../../src/modules/weather/weather.model.js';
import ExternalServiceError from '../../../src/shared/errors/ExternalServiceError.js';
import errorsMessages from '../../../src/shared/utils/errorsMessages.js';

// Request to test
const request = supertest(app);

// Testes de integração (HTTP + DB) > fluxo de erro na busca de previsão de tempo
// requisição HTTP > getTodayForecast > Service (com requestToOpenMeteo mockado)

describe('Get Today Forecast Error Flow > GET "/weather"', () => {
  // ---------------------
  // ExternalServiceError
  // ---------------------

  it('Deve retornar erro 502 quando a OpenMeteo falhar', async () => {
    // Teste
    requestToOpenMeteo.mockRejectedValue(
      new ExternalServiceError(
        `${errorsMessages.externalService} Não foi possível buscar dados da OpenMeteo.`,
      ),
    );

    const error = await request.get('/weather');

    expect(error.type).toMatch(/json/);
    expect(error.status).toBe(502);

    expect(error.body.message).toBe(
      `${errorsMessages.externalService} Não foi possível buscar dados da OpenMeteo.`,
    );

    // Persistência
    const forecast = await WeatherModel.findOne();

    expect(forecast).toBeNull();
  });
});
