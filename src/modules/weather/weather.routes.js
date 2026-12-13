import { Router } from 'express';
import getTodayForecast from './weather.controller.js';

// Cria um roteador para a rota principal de previsão do tempo
const router = Router();

// -------------
// Rota pública
// -------------

// getTodayForecast > '/weather'
router.get('/', getTodayForecast);

export default router;
