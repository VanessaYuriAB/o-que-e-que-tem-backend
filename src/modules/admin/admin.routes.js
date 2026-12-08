import { Router } from 'express';
import { celebrateForAccessToken } from '../auth/auth.validation.js';
import env from '../../config/env.js';
import { accessMiddleware } from '../auth/auth.middleware.js';
import roleMiddleware from '../../shared/middlewares/roleMiddleware.js';
import {
  celebrateForConfirmOrderStatus,
  celebrateForDeleteProduct,
  celebrateForRegisterNewProduct,
  celebrateForReplyMessage,
  celebrateForTodayAndTomorrowOrders,
  celebrateForTodayAndTomorrowSubscriptionOrders,
} from './admin.validation.js';
import {
  confirmOrderStatus,
  deleteProduct,
  getMsgsToReply,
  getAllProducts,
  getOrdersByTodayAndTomorrow,
  getSubscriptionOrdersByTodayAndTomorrow,
  registerNewProduct,
  replyMessage,
} from './admin.controller.js';
import validateContentType from '../../shared/middlewares/validateContentType.js';

// Cria um roteador para a rota principal de admin
const router = Router();

// -----------------------------------------------------
// Rotas privadas
// (exigem autenticação via JWT + autorização via role)
// -----------------------------------------------------

// Rota teste para ambiente de desenvolvimento/teste > '/admin/health'
if (env.NODE_ENV !== 'production') {
  router.get(
    '/health',
    celebrateForAccessToken,
    accessMiddleware,
    roleMiddleware('admin'), // rota utilizada para testes do roleMiddleware
    (req, res) => {
      res.json({
        status: 'admin ok',
        role: req.user.role,
      });
    },
  );
}

// getOrdersByTodayAndTomorrow > '/admin/orders/:todayString'
router.get(
  '/orders/:todayString',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  celebrateForTodayAndTomorrowOrders,
  getOrdersByTodayAndTomorrow,
);

// getSubscriptionOrdersByTodayAndTomorrow > '/admin/subscriptions/orders/:todayString'
router.get(
  '/subscriptions/orders/:todayString',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  celebrateForTodayAndTomorrowSubscriptionOrders,
  getSubscriptionOrdersByTodayAndTomorrow,
);

// confirmOrderStatus > '/admin/status/all-orders/:orderId' > Query: ?n=numero-do-pedido
router.patch(
  '/status/all-orders/:orderId',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  celebrateForConfirmOrderStatus,
  confirmOrderStatus,
);

// registerNewProduct > '/admin/menu'
router.post(
  '/menu',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  validateContentType,
  celebrateForRegisterNewProduct,
  registerNewProduct,
);

// getAllProducts > '/admin/menu'
router.get(
  '/menu',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  getAllProducts,
);

// deleteProduct > '/admin/menu/:productId'
router.delete(
  '/menu/:productId',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  celebrateForDeleteProduct,
  deleteProduct,
);

// getMsgsToReply > '/admin/messages'
router.get(
  '/messages',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  getMsgsToReply,
);

// replyMessage > '/admin/messages/:msgId'
router.post(
  '/messages/:msgId',
  celebrateForAccessToken,
  accessMiddleware,
  roleMiddleware('admin'),
  validateContentType,
  celebrateForReplyMessage,
  replyMessage,
);

export default router;
