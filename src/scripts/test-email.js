import 'dotenv/config';
import { sendEmail } from '../services/email.service.js';

const testEmail = async () => {
  try {
    const result = await sendEmail({
      to: 'bdep24240@gmail.com',
      subject: 'Candiq Email Test',
      html: '<h1>Hello!</h1><p>Your Candiq email service is working.</p>',
      text: 'Your Candiq email service is working.',
    });

    console.log('Email submitted successfully:', result);
  } catch (error) {
    console.error('Test failed:', error.message);
  }
};

testEmail();
