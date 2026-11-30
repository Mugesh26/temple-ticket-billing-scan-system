function errorHandler(err, req, res, next) {
  console.error('[ERROR]', {
    path: req.path,
    method: req.method,
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });

  // Handle postgres duplicate key error
  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      error: 'Conflict',
      message: 'A record with this unique value already exists.',
      detail: err.detail
    });
  }

  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: err.name || 'InternalServerError',
    message: err.message || 'An unexpected server error occurred'
  });
}

module.exports = errorHandler;
