import { celebrate, Joi } from 'celebrate';
import { PRODUCTS_CATEGORIES } from '../../shared/utils/constants.js';

// getOrdersByTodayAndTomorrow > '/admin/orders/:todayString'
const celebrateForTodayAndTomorrowOrders = celebrate({
  params: Joi.object({
    todayString: Joi.string()
      .pattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
      .required(),
  }),
});

// getSubscriptionOrdersByTodayAndTomorrow > '/admin/subscriptions/orders/:todayString'
const celebrateForTodayAndTomorrowSubscriptionOrders = celebrate({
  params: Joi.object({
    todayString: Joi.string()
      .pattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
      .required(),
  }),
});

// confirmOrderStatus > '/admin/status/all-orders/:orderId' > Query: ?n=numero-do-pedido

// replyUserMessage > '/admin/messages'

// registerNewProduct > '/admin/menu'
const celebrateForRegisterNewProduct = celebrate({
  body: Joi.object()
    .keys({
      productName: Joi.string().required(),
      category: Joi.string()
        .valid(...PRODUCTS_CATEGORIES)
        .required(),
      qtyAvailable: Joi.number().min(0).required(),
      partnerName: Joi.string().required(),
      availableUntil: Joi.date().required(),
    })
    .unknown(false),
});

// deleteProduct > '/admin/menu/:productId'
const celebrateForDeleteProduct = celebrate({
  params: Joi.object({
    productId: Joi.string().hex().length(24).required(),
  }),
});

export {
  celebrateForRegisterNewProduct,
  celebrateForDeleteProduct,
  celebrateForTodayAndTomorrowOrders,
  celebrateForTodayAndTomorrowSubscriptionOrders,
};
