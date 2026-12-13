import logger from '../../shared/logger/logger.js';
import ExternalServiceError from '../../shared/errors/ExternalServiceError.js';
import errorsMessages from '../../shared/utils/errorsMessages.js';

const requestToOpenMeteo = async () => {
  try {
    const response = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=-23.5505&longitude=-46.6333&timezone=America%2FSao_Paulo&forecast_days=1&daily=weather_code,temperature_2m_max,temperature_2m_min&current=temperature_2m',
    );

    if (!response.ok) {
      const body = await response.text();

      throw new Error(`OpenMeteo retornou ${response.status}: ${body}`);
    }

    return await response.json();
  } catch (error) {
    logger.error({
      message: 'Falha ao solicitar dados da OpenMeteo',
      errorMessage: error.message,
    });

    throw new ExternalServiceError(
      `${errorsMessages.externalService} Não foi possível buscar dados da OpenMeteo.`,
    );
  }
};

export default requestToOpenMeteo;
