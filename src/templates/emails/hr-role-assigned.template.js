import { emailLayout, escapeHtml } from './helpers.js';

export const hrRoleAssignedEmailTemplate = ({ hrName }) => {
  return emailLayout({
    title: 'Your CandiQ Role Has Changed',
    preheader: 'Your CandiQ account now has HR access.',
    content: `
      <h2 style="color:#2563eb;">
        Hello, ${escapeHtml(hrName)}!
      </h2>
      <p>Your CandiQ account role has been updated to HR.</p>
      <p>You can now sign in with your existing account credentials and access HR features.</p>
      <p>If you did not expect this change, please contact your administrator.</p>
    `,
  });
};
