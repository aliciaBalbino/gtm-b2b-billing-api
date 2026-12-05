function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    error: err.code || 'INTERNAL_SERVER_ERROR',
    message: err.message || 'Erro interno do servidor.'
  });
}

module.exports = errorHandler;