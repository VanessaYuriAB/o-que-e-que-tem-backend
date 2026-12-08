const errorsMessages = {
  badRequest: 'Requisição inválida.',
  config: 'Erro de configuração do ambiente.',
  conflict: 'Cadastro já existente.',
  externalService:
    'Gateway inválido. Falha temporária de comunicação com o serviço. Tente novamente em instantes.',
  forbidden: 'Não permitido.',
  notFound: 'Não localizado.',
  rateLimit: 'Limite de solicitações atingido.',
  unauthorized: 'Não autorizado.',
  unsupportedMediaType: 'Formato do payload não é um formato suportado.',
};

export default errorsMessages;
