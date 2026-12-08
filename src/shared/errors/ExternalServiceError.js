class ExternalServiceError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 502;
    this.name = 'ExternalServiceError';
  }
}

export default ExternalServiceError;
