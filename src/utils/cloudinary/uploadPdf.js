import cloudinary from '../../config/cloudinary.js';

export const uploadPdf = (file) => {
  return new Promise((resolve, reject) => {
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
          originalName: file.originalname,
        });
      }
    );

    uploadStream.end(file.buffer);
  });
};