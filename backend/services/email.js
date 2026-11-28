
const fs = require("node:fs/promises");
const path = require("node:path");
const { Resend } = require("resend");

// Private directory for locally generated test emails.
const developmentMailDirectory = path.join(
  __dirname,
  "..",
  ".local-mail"
);

// Send an email using Resend, or save it locally
// while testing without a verified email domain.
async function sendEmail({ to, subject, text }) {
  const isDevelopment =
    process.env.EMAIL_MODE === "development" &&
    process.env.NODE_ENV !== "production";

  if (isDevelopment) {
    await fs.mkdir(developmentMailDirectory, {
      recursive: true,
      mode: 0o700
    });

    const filename =
      `${Date.now()}-${require("node:crypto").randomUUID()}.txt`;

    const filePath = path.join(
      developmentMailDirectory,
      filename
    );

    await fs.writeFile(
      filePath,
      `To: ${to}\nSubject: ${subject}\n\n${text}`,
      { encoding: "utf8", mode: 0o600 }
    );

    console.log("Development email saved locally.");

    return { success: true, development: true };
  }

  // Production email delivery through Resend.
  if (!process.env.RESEND_API_KEY ||
      !process.env.EMAIL_FROM) {
    throw new Error("Resend email configuration is missing");
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: [to],
    subject,
    text
  });

  if (error) {
    throw new Error(`Email delivery failed: ${error.message}`);
  }

  return { success: true, id: data?.id };
}

module.exports = { sendEmail };
