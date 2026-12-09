import nodemailer from 'nodemailer';

/**
 * Email is driven entirely by .env — no hardcoded credentials.
 * Required keys (server/.env):
 *   SMTP_HOST   e.g. smtp.gmail.com  (Outlook: smtp-mail.outlook.com)
 *   SMTP_PORT   e.g. 587
 *   SMTP_USER   the sending email address
 *   SMTP_PASS   app password (NOT the normal account password)
 *   SMTP_FROM   e.g. "MISA Zambia <no-reply@misazambia.org.uk>"
 *
 * If any required key is missing/empty, email is skipped gracefully (logged, never throws),
 * so the app keeps working and in-app notifications are unaffected. MISA swaps in their own
 * credentials at handover with zero code changes.
 */

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

const isConfigured = Boolean(SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS);

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
if (isConfigured) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export interface SendEmailResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
  messageId?: string;
}

export const isEmailConfigured = (): boolean => isConfigured;

export const sendEmail = async (
  to: string,
  subject: string,
  html: string,
  text?: string
): Promise<SendEmailResult> => {
  if (!isConfigured || !transporter) {
    console.log(`[mailer] SMTP not configured — skipping email to ${to} ("${subject}")`);
    return { sent: false, skipped: true };
  }
  try {
    const from = SMTP_FROM || SMTP_USER!;
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    });
    console.log(`[mailer] sent "${subject}" to ${to} (id: ${info.messageId})`);
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[mailer] FAILED to send "${subject}" to ${to}: ${msg}`);
    return { sent: false, error: msg };
  }
};

/** Verify SMTP connectivity/credentials without sending a real email. */
export const verifyEmailConnection = async (): Promise<SendEmailResult> => {
  if (!isConfigured || !transporter) return { sent: false, skipped: true, error: 'SMTP not configured' };
  try {
    await transporter.verify();
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
};
