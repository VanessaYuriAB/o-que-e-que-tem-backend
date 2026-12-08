import Product from '../menu/product.model.js';
import NotFoundError from '../../shared/errors/NotFoundError.js';
import errorsMessages from '../../shared/utils/errorsMessages.js';
import Order from '../orders/order.model.js';
import SubscriptionOrder from '../subscriptions/subscription-order.model.js';
import BadRequestError from '../../shared/errors/BadRequestError.js';
import Message from '../contact/message.model.js';
import sendReplyMsgNotificationToUser from './admin.service.js';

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
  // createdAt = instante real → filtro local
  const orders = await Order.find({
    createdAt: {
      $gte: today,
      $lt: dateAfterTomorrow,
    },
  }).sort({ createdAt: 1 });

  return res.send(orders);
};

// getSubscriptionOrdersByTodayAndTomorrow > '/admin/subscriptions/orders/:todayString'
const getSubscriptionOrdersByTodayAndTomorrow = async (req, res) => {
  const today = new Date(`${req.params.todayString}T00:00:00.000Z`);

  const dateAfterTomorrow = new Date(today);
  dateAfterTomorrow.setUTCDate(dateAfterTomorrow.getUTCDate() + 2);

  if (isNaN(today.getTime()) || isNaN(dateAfterTomorrow.getTime())) {
    throw new BadRequestError(`${errorsMessages.badRequest} Data.`);
  }

  // Busca por intervalo
  // day = data de agenda → filtro UTC
  const subscriptionOrders = await SubscriptionOrder.find({
    day: {
      $gte: today,
      $lt: dateAfterTomorrow,
    },
  }).sort({
    day: 1,
    time: 1,
  });

  return res.send(subscriptionOrders);
};

// confirmOrderStatus > '/admin/status/all-orders/:orderId' > Query: ?n=numero-do-pedido
const confirmOrderStatus = async (req, res) => {
  const id = req.params.orderId;
  const number = req.query.n;

  // Pedidos de assinatura
  if (number.startsWith('S')) {
    const subscriptionOrder = await SubscriptionOrder.findById(id).orFail(
      () => {
        throw new NotFoundError(
          `${errorsMessages.notFound} Erro ao confirmar entrega de pedido de assinatura: não existe pedido com id ${id} e número ${number} (Recurso não encontrado).`,
        );
      },
    );

    Object.assign(subscriptionOrder, { status: 'entregue' });

    await subscriptionOrder.save();

    return res.sendStatus(204); // No Content
  }

  // Pedidos avulsos
  const order = await Order.findById(id).orFail(() => {
    throw new NotFoundError(
      `${errorsMessages.notFound} Erro ao confirmar entrega de pedido avulso: não existe pedido com id ${id} e número ${number} (Recurso não encontrado).`,
    );
  });

  Object.assign(order, { status: 'entregue' });

  await order.save();

  return res.sendStatus(204); // No Content
};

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

// getAllProducts > '/admin/menu'
const getAllProducts = async (req, res) => {
  const itemsMenu = await Product.find().lean();

  // Envia dados conforme contrato do endpoint no frontend
  return res.send({ itemsMenu });
};

// deleteProduct > '/admin/menu/:productId'
const deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.productId);

  if (!product) {
    throw new NotFoundError(
      `${errorsMessages.notFound} Erro ao remover produto: item não encontrado.`,
    );
  }

  return res.status(204).end(); // No Content
};

// getMsgsToReply > '/admin/messages'
const getMsgsToReply = async (req, res) => {
  const sortedMsgs = await Message.find({
    status: false,
  })
    .sort({ createdAt: 1 })
    .lean();

  return res.send(sortedMsgs);
};

// replyMessage > '/admin/messages/:msgId'
const replyMessage = async (req, res) => {
  const msg = await Message.findById(req.params.msgId).orFail(() => {
    throw new NotFoundError(
      `${errorsMessages.notFound} Erro ao responder mensagem: não existe mensagem com o id solicitado (Recurso não encontrado).`,
    );
  });

  if (req.body.method === 'email') {
    await sendReplyMsgNotificationToUser(msg, req.body.response);
    // Se erro, service lança 'new ExternalServiceError' para errorHandler
  } else if (req.body.method === 'whatsapp') {
    // Enviar msg de resposta por WhatsApp
  }

  // Se sucesso no envio da notificação ao usuário
  const fieldsToUpdate = {
    status: true,
    responseAt: new Date(),
    response: req.body.response,
  };

  Object.assign(msg, fieldsToUpdate);

  await msg.save();

  return res.sendStatus(204); // No Content
};

export {
  registerNewProduct,
  deleteProduct,
  getOrdersByTodayAndTomorrow,
  getSubscriptionOrdersByTodayAndTomorrow,
  confirmOrderStatus,
  getAllProducts,
  getMsgsToReply,
  replyMessage,
};
