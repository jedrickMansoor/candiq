import { emailLayout, escapeHtml } from './helpers.js';

export const hiredEmailTemplate = ({ applicantName }) => {
  return emailLayout({
    title: "Congratulations! You're Hired",
    preheader: 'We are excited to welcome you to the team.',
    content: `
      <h2 style="color:#16a34a;">
        Congratulations, ${escapeHtml(applicantName)}!
      </h2>
      <p>We are delighted to inform you that you have been selected for the position!</p>
      <p>Your skills and qualifications impressed our recruitment team.</p>
      <p>
        Our team will contact you with further details regarding the next
        steps and onboarding process.
      </p>
      <h3>Welcome aboard!</h3>
      <p>We are excited to have you with us.</p>
    `,
  });
};
