import Weather from './weather.model.js';
import requestToOpenMeteo from './weather.service.js';
import WEATHER_CODES from './weather.constants.js';

// getTodayForecast > '/weather'
const getTodayForecast = async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let todayForecast = await Weather.findOne({
    createdAt: { $gte: today },
  });

  // Chama a API OpenMeteo
  // Se erro, service lança 'new ExternalServiceError' para errorHandler
  const data = await requestToOpenMeteo();

  if (!todayForecast) {
    todayForecast = await Weather.create({
      code: data.daily.weather_code[0],
      maximum: data.daily.temperature_2m_max[0],
      minimum: data.daily.temperature_2m_min[0],
    });
  }

  // Adiciona descrição e atualiza temperatura atual
  return res.send({
    ...todayForecast.toObject(),
    description: WEATHER_CODES[todayForecast.code],
    current: data.current.temperature_2m,
  });
};

export default getTodayForecast;
