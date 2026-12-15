import 'dotenv/config';
import cloudinary from './config/cloudinary.js';

try {
  const result = await cloudinary.uploader.upload(
    'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    {
      resource_type: 'image',
      folder: 'candiq/test',
    }
  );

  console.log('UPLOAD SUCCESS:', result.secure_url);
} catch (error) {
  console.log('UPLOAD FAILED:', error);
}
