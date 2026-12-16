import { emailButton, emailLayout, escapeHtml } from './helpers.js';

export const interviewScheduledEmailTemplate = ({
  applicantName = 'Applicant',
  jobTitle = 'the position',
  scheduledAt,
  duration = 30,
  timezone = 'Asia/Karachi',
  joinUrl,
  rescheduled = false,
}) => {
  const date = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(new Date(scheduledAt));
  const heading = rescheduled
    ? 'Your Interview Has Been Rescheduled'
    : 'Your Interview Has Been Scheduled';

  return emailLayout({
    title: heading,
    preheader: heading,
    content: `
      <h2 style="color:#2563eb;">${escapeHtml(heading)}</h2>
      <p>Hello ${escapeHtml(applicantName)},</p>
      <p>
        ${rescheduled
          ? 'The recruitment team has updated your interview details.'
          : 'The recruitment team has scheduled an interview for you.'}
      </p>
      <div style="background:#f1f5f9;padding:20px;border-radius:8px;margin:20px 0;">
        <p><strong>Position:</strong> ${escapeHtml(jobTitle)}</p>
        <p><strong>Date and time:</strong> ${escapeHtml(date)}</p>
        <p><strong>Time zone:</strong> ${escapeHtml(timezone)}</p>
        <p><strong>Duration:</strong> ${escapeHtml(duration)} minutes</p>
      </div>
      ${joinUrl ? `<p>${emailButton('Join interview', joinUrl)}</p>` : ''}
      <p>We look forward to meeting you!</p>
    `,
  });
};
