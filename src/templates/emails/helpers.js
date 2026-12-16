import { emailStyles } from './styles.js';

export const escapeHtml = (value = '') => {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[char];
  });
};

export const emailLayout = ({ title, preheader = '', content }) => {
  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${escapeHtml(title)}</title>
      </head>
      <body style="${emailStyles.body}">
        <div style="display:none;max-height:0;overflow:hidden;">
          ${escapeHtml(preheader)}
        </div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="${emailStyles.container}">
                <tr>
                  <td style="${emailStyles.header}">
                    <h1 style="margin:0;font-size:28px;">CandiQ</h1>
                    <p style="margin:8px 0 0;font-size:13px;">
                      AI-Powered Recruitment Platform
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="${emailStyles.content}">
                    ${content}
                  </td>
                </tr>
                <tr>
                  <td style="${emailStyles.footer}">
                    <p>© ${new Date().getFullYear()} CandiQ</p>
                    <p>Smart Hiring. Better Decisions.</p>
                    <p>This is an automated email. Please do not reply.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
};

export const emailButton = (text, url) => `
  <a href="${escapeHtml(url)}" style="${emailStyles.button}">
    ${escapeHtml(text)}
  </a>
`;
