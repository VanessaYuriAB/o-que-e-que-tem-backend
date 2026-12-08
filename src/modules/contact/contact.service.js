import sendEmail from '../../shared/services/email.service.js';
import env from '../../config/env.js';
import logger from '../../shared/logger/logger.js';
import ExternalServiceError from '../../shared/errors/ExternalServiceError.js';
import errorsMessages from '../../shared/utils/errorsMessages.js';

const sendUserMsgNotificationToAdmin = async (msgPayload) => {
  try {
    const resultData = await sendEmail(
      env.ADMIN_EMAIL,
      'Nova mensagem de usuário recebida',
      `
      <h2>Nova mensagem de usuário</h2>

      <p><strong>Nome:</strong> ${msgPayload.userName}</p>
      <p><strong>Email:</strong> ${msgPayload.email}</p>
      <p><strong>WhatsApp:</strong> ${msgPayload.whatsapp}</p>
      <p><strong>Método preferido:</strong> ${msgPayload.method}</p>

      <hr>

      <p>${msgPayload.message}</p>
    `,
    );

    logger.info('Notificação enviada ao admin (nova mensagem de usuário)', {
      emailId: resultData.id,

      email: msgPayload.email,
      userName: msgPayload.userName,
    });
  } catch (error) {
    logger.error({
      message:
        'Falha ao enviar notificação ao admin (nova mensagem de usuário)',

      resendError: error,
      stack: error.stack,

      userInfos: { email: msgPayload.email, userName: msgPayload.userName },
    });

    throw new ExternalServiceError(
      `${errorsMessages.externalService} Não foi possível enviar a notificação (e-mail) de nova msg ao admin.`,
    );
  }
};

export default sendUserMsgNotificationToAdmin;
