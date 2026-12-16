import { emailLayout, escapeHtml } from './helpers.js';

export const otpEmailTemplate = ({ otp }) => {
  return emailLayout({
    title: 'Verify Your Email',
    preheader: 'Your CandiQ verification code.',
    content: `
      <h2 style="color:#0f172a;">Verify Your Email</h2>
      <p>Hello,</p>
      <p>Use the following verification code to verify your email address.</p>
      <div style="margin:30px 0;padding:22px;background:#eff6ff;text-align:center;border-radius:8px;">
        <h1 style="margin:0;color:#2563eb;letter-spacing:10px;font-size:32px;">
          ${escapeHtml(otp)}
        </h1>
      </div>
      <p>This code expires in 10 minutes.</p>
      <p>If you didn't request this code, ignore this email.</p>
    `,
  });
};
