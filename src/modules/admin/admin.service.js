import sendEmail from '../../shared/services/email.service.js';
import env from '../../config/env.js';
import logger from '../../shared/logger/logger.js';
import ExternalServiceError from '../../shared/errors/ExternalServiceError.js';
import errorsMessages from '../../shared/utils/errorsMessages.js';

const sendReplyMsgNotificationToUser = async (msgData, responseData) => {
  try {
    const resultData = await sendEmail(
      env.ADMIN_EMAIL, // msgData.email
      'Sua mensagem para "O que é que tem? Na sopa, creme ou patê" foi respondida',
      `
      <h2>Olá, ${msgData.userName}, aqui está a resposta para sua mensagem</h2>

      <p><strong>Resposta:</strong> ${responseData}</p>

      <p><strong>Mensagem:</strong> ${msgData.message}</p>

      <hr>

      <p>Qualquer outra dúvida, não hesite em nos contatar novamente.</p>
      <p>Boas sopas... cremes ou patês :)</p>
    `,
    );

    logger.info(
      'Notificação de resposta enviada ao usuário (nova resposta enviada)',
      {
        emailId: resultData.id,

        email: msgData.email,
        userName: msgData.userName,
        msgId: msgData._id,
      },
    );
  } catch (error) {
    logger.error({
      message:
        'Falha ao enviar notificação de resposta ao usuário (nova resposta ao usuário)',

      resendError: error,
      stack: error.stack,

      msgInfos: {
        email: msgData.email,
        userName: msgData.userName,
        msgId: msgData._id,
      },
    });

    throw new ExternalServiceError(
      `${errorsMessages.externalService} Não foi possível enviar a notificação (e-mail) ao usuário. Falha temporária de comunicação com o serviço. Tente novamente em instantes.`,
    );
  }
};

export default sendReplyMsgNotificationToUser;
