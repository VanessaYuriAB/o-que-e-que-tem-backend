import Product from '../menu/product.model.js';
import NotFoundError from '../../shared/errors/NotFoundError.js';
import errorsMessages from '../../shared/utils/errorsMessages.js';
import Order from '../orders/order.model.js';
import SubscriptionOrder from '../subscriptions/subscription-order.model.js';
import BadRequestError from '../../shared/errors/BadRequestError.js';

// getOrdersByTodayAndTomorrow > '/admin/orders/:todayString'
const getOrdersByTodayAndTomorrow = async (req, res) => {
  // Monta datas utilizando o timezone local
  // Não é utilizado new Date('YYYY-MM-DD') porque essa sintaxe é interpretada em UTC pelo JavaScript e pode deslocar a data dependendo do fuso horário da aplicação
  const [year, month, day] = req.params.todayString.split('-').map(Number);

  // month - 1 porque os meses em JavaScript variam de 0 (Janeiro) a 11 (Dezembro)
  const today = new Date(year, month - 1, day, 0, 0, 0, 0);

  // Início da data depois da data seguinte para consulta por intervalo
  const dateAfterTomorrow = new Date(today);
  dateAfterTomorrow.setDate(dateAfterTomorrow.getDate() + 2);

  if (isNaN(today.getTime()) || isNaN(dateAfterTomorrow.getTime())) {
    throw new BadRequestError(`${errorsMessages.badRequest} Data.`);
  }

  // Busca por intervalo
  const orders = await Order.find({
    createdAt: {
      $gte: today,
      $lt: dateAfterTomorrow,
    },
  });

  res.send(orders);
};

// getSubscriptionOrdersByTodayAndTomorrow > '/admin/subscriptions/orders/:todayString'
const getSubscriptionOrdersByTodayAndTomorrow = async (req, res) => {
  // Vide comentários de getOrdersByTodayAndTomorrow
  const [year, month, day] = req.params.todayString.split('-').map(Number);

  const today = new Date(year, month - 1, day, 0, 0, 0, 0);

  const dateAfterTomorrow = new Date(today);
  dateAfterTomorrow.setDate(dateAfterTomorrow.getDate() + 2);

  if (isNaN(today.getTime()) || isNaN(dateAfterTomorrow.getTime())) {
    throw new BadRequestError(`${errorsMessages.badRequest} Data.`);
  }

  // Busca por intervalo
  const subscriptionOrders = await SubscriptionOrder.find({
    createdAt: {
      $gte: today,
      $lt: dateAfterTomorrow,
    },
  });

  res.send(subscriptionOrders);
};

// confirmOrderStatus > '/admin/status/all-orders/:orderId' > Query: ?n=numero-do-pedido

// replyUserMessage > '/admin/messages'

// registerNewProduct > '/admin/menu'
const registerNewProduct = async (req, res) => {
  const newProduct = await Product.create({
    productName: req.body.productName,
    category: req.body.category,
    qtyAvailable: req.body.qtyAvailable,
    partnerName: req.body.partnerName,
    availableUntil: req.body.availableUntil,
  });

  return res.status(201).send(newProduct);
};

// deleteProduct > '/admin/menu/:productId'
const deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.productId);

  if (!product) {
    throw new NotFoundError(
      `${errorsMessages.notFound} Erro ao remover produto: item não encontrado.`,
    );
  }

  return res.status(204).end();
};

export {
  registerNewProduct,
  deleteProduct,
  getOrdersByTodayAndTomorrow,
  getSubscriptionOrdersByTodayAndTomorrow,
};
