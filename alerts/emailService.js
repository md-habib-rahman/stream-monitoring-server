require("dotenv").config();

const nodemailer = require("nodemailer");
const {
  getAlertRecipients,
} = require("../repositories/alertRecipientRepository");

const transporter = nodemailer.createTransport({
  service: "gmail",

  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function deliverEmail(subject, html, recipients) {
  try {
    if (recipients.length === 0) {
      console.error("Email not sent: no recipients are configured.");
      return false;
    }

    const info = await transporter.sendMail({
      from: `"Wildroots - AutoSender" <${process.env.EMAIL_USER}>`,

      to: recipients,

      subject,

      html,
    });

    console.log("Email sent:", info.messageId);

    return true;
  } catch (error) {
    console.error("Email error:", error.message);
    return false;
  }
}

async function sendEmail(subject, html) {
  try {
    const recipients = (await getAlertRecipients()).map(({ email }) => email);
    return deliverEmail(subject, html, recipients);
  } catch (error) {
    console.error("Email recipient lookup failed:", error.message);
    return false;
  }
}

async function sendEmailToRecipients(subject, html, recipients) {
  return deliverEmail(subject, html, recipients);
}

module.exports = {
  sendEmail,
  sendEmailToRecipients,
};
