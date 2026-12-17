import cloudinary from '../../config/cloudinary.js';

export const uploadPdf = (file) => {
  return new Promise((resolve, reject) => {
    if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
      return reject(new Error('A valid PDF buffer is required'));
    }

    const originalName =
      file.originalname ||
      file.originalName ||
      'applicant-cv.pdf';

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'candiq/applications/cvs',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          console.error('Cloudinary Upload Error:', {
            message: error.message,
            http_code: error.http_code,
            name: error.name,
          });

          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          originalName,
        });
      }
    );

    uploadStream.end(file.buffer);
  });
};
