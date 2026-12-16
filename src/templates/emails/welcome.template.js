import { emailLayout, escapeHtml } from './helpers.js';

export const welcomeEmailTemplate = ({ userName }) => {
  return emailLayout({
    title: 'Welcome to CandiQ',
    preheader: 'Your CandiQ account is ready!',
    content: `
      <h2 style="color:#2563eb;">Welcome, ${escapeHtml(userName)}!</h2>
      <p>Thank you for creating your account on CandiQ.</p>
      <p>
        We're excited to have you on board. CandiQ helps connect talented
        candidates with exciting career opportunities.
      </p>
      <p>
        You can now explore job opportunities, manage your profile, and track
        your applications.
      </p>
      <p>Best of luck with your career journey!</p>
    `,
  });
};
