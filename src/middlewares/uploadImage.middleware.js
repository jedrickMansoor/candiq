import multer from 'multer';

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      const error = new Error('Only image files are allowed');
      error.statusCode = 400;
      return cb(error);
    }
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

function uploadImage(fieldName) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (error) => {
      if (error) {
        error.statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        return next(error);
      }
      next();
    });
  };
}

export default uploadImage;
