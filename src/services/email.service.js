const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

export const sendEmail = async ({ to, subject, html }) => {
  try {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const senderName = process.env.BREVO_SENDER_NAME?.trim();
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();

    if (!apiKey) {
      throw new Error("BREVO_API_KEY is missing");
    }

    if (!senderName || !senderEmail) {
      throw new Error("Brevo sender configuration is missing");
    }

    if (!to || !subject || !html) {
      throw new Error("Email recipient, subject and HTML are required");
    }

    const recipient = typeof to === "string" ? { email: to } : to;

    const response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [recipient],
        subject,
        htmlContent: html,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Brevo API Error:", {
        status: response.status,
        message: data.message,
        code: data.code,
      });

      throw new Error(data.message || "Failed to send email");
    }

    return {
      success: true,
      messageId: data.messageId,
    };
  } catch (error) {
    console.error("Email Service Error:", error.message);
    throw error;
  }
};
  