import { emailLayout, escapeHtml } from './helpers.js';

export const shortlistedEmailTemplate = ({ applicantName }) => {
  return emailLayout({
    title: "You've Been Shortlisted!",
    preheader: 'Congratulations! Your application has progressed.',
    content: `
      <h2 style="color:#16a34a;">
        Congratulations, ${escapeHtml(applicantName)}!
      </h2>
      <p>We are pleased to inform you that your application has been shortlisted.</p>
      <p>
        Our recruitment team has reviewed your application and would like to
        move forward with your candidacy.
      </p>
      <p>We will contact you with further details about the next steps.</p>
      <p>Thank you for your interest in joining our team!</p>
    `,
  });
};
