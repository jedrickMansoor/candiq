import { emailLayout, escapeHtml } from './helpers.js';

export const passwordResetEmailTemplate = ({ password }) => {
  return emailLayout({
    title: 'Your New Password',
    preheader: 'Your CandiQ password has been reset.',
    content: `
      <h2 style="color:#0f172a;">Your New Password</h2>
      <p>Hello,</p>
      <p>Your password reset request was completed. Use the password below to sign in:</p>
      <div style="margin:24px 0;padding:18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-align:center;">
        <p style="margin:0;font-size:20px;font-weight:700;letter-spacing:1px;color:#0f172a;">
          ${escapeHtml(password)}
        </p>
      </div>
      <p>For security, please change this password after you sign in.</p>
      <p>If you did not request this, contact support immediately.</p>
    `,
  });
};
