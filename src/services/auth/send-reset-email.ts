import "server-only";

import nodemailer from "nodemailer";
import { passwordResetMessage, type ResetEmailConfig } from "./password-reset";

export async function sendPasswordResetEmail(config: ResetEmailConfig, to: string, resetUrl: string, brandName: string): Promise<void> {
  const message = passwordResetMessage(resetUrl, brandName);
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.password },
  });
  await transport.sendMail({
    from: config.from,
    to,
    subject: message.subject,
    text: message.text,
  });
}
