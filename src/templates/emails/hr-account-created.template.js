import { emailLayout, escapeHtml } from './helpers.js';

export const hrAccountCreatedEmailTemplate = ({ hrName, email, password }) => {
  return emailLayout({
    title: 'Your CandiQ HR Account',
    preheader: 'Your HR account has been created.',
    content: `
      <h2 style="color:#2563eb;">
        Welcome to CandiQ, ${escapeHtml(hrName)}!
      </h2>
      <p>An administrator has created an HR account for you.</p>
      <p>You can use the following credentials to sign in:</p>
      <div style="background:#f1f5f9;padding:20px;border-radius:8px;margin:20px 0;">
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Temporary Password:</strong> ${escapeHtml(password)}</p>
      </div>
      <p style="color:#dc2626;">
        For security reasons, change your password immediately after signing in.
      </p>
      <p>Welcome to the CandiQ team!</p>
    `,
  });
};
