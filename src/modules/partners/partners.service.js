import sendEmail from '../../shared/services/email.service.js';
import env from '../../config/env.js';
import logger from '../../shared/logger/logger.js';
import ExternalServiceError from '../../shared/errors/ExternalServiceError.js';
import errorsMessages from '../../shared/utils/errorsMessages.js';

const sendNewPartnerNotificationToAdmin = async (partnerPayload) => {
  try {
    const resultData = await sendEmail(
      env.ADMIN_EMAIL,
      'Nova inscrição de parceria recebida',
      `
      <h2>Novo mercado parceiro</h2>

      <p><strong>Nome:</strong> ${partnerPayload.userName}</p>
      <p><strong>Email:</strong> ${partnerPayload.email}</p>
      <p><strong>Telefone:</strong> ${partnerPayload.tel}</p>

      <hr>

      <p><strong>Método preferido:</strong> ${partnerPayload.contactMethod ?? 'Não informado'}</p>

      <hr>

      <p><strong>Razão Social:</strong> ${partnerPayload.companyName}</p>
      <p><strong>CNPJ:</strong> ${partnerPayload.cnpj}</p>

       <hr>

      <p><strong>CEP:</strong> ${partnerPayload.cep}</p>

      <p><strong>Endereço:</strong> ${partnerPayload.address ?? 'Não informado'}</p>
      <p><strong>Nº:</strong> ${partnerPayload.numberAddress ?? 'Não informado'}</p>
      <p><strong>Complemento:</strong> ${partnerPayload.complementAddress ?? 'Não informado'}</p>
      <p><strong>Bairro:</strong> ${partnerPayload.district ?? 'Não informado'}</p>
    `,
    );

    logger.info('Notificação enviada ao admin (novo mercado parceiro)', {
      emailId: resultData.id,

      email: partnerPayload.email,
      userName: partnerPayload.userName,
      companyName: partnerPayload.companyName,
    });
  } catch (error) {
    logger.error({
      message: 'Falha ao enviar notificação ao admin (novo mercado parceiro)',

      resendError: error,
      stack: error.stack,

      partnerInfos: {
        email: partnerPayload.email,
        userName: partnerPayload.userName,
        companyName: partnerPayload.companyName,
      },
    });

    throw new ExternalServiceError(
      `${errorsMessages.externalService} Não foi possível enviar a notificação (e-mail) de novo fornecedor ao admin.`,
    );
  }
};

export default sendNewPartnerNotificationToAdmin;
