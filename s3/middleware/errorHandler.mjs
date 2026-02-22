import multer from 'multer';

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      error: 'File too large',
      message: err.message || 'File size exceeds the allowed limit.',
    });
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      error: 'Unexpected field',
      message: 'Check the form field name (image, video, or document).',
    });
  }

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error: 'Upload error',
      message: err.message,
    });
  }

  if (err.message && /invalid file type|no file/i.test(err.message)) {
    return res.status(400).json({
      error: 'Bad request',
      message: err.message,
    });
  }

  console.error(err);
  res.status(500).json({
    error: 'Internal server error',
    message: 'An unexpected error occurred.',
  });
}

export default errorHandler;
