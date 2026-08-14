import { createTransport, type Transporter } from "nodemailer";
import { config } from "../config";

export interface OutgoingMail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html?: string;
}

let transport: Transporter | undefined;

/**
 * Locally this is Mailpit, which accepts anything and delivers nowhere. A real
 * relay differs only by the environment it is configured from.
 */
function mailer(): Transporter {
  transport ??= createTransport({
    host: config().MAIL_HOST,
    port: config().MAIL_PORT,
    secure: false,
    ignoreTLS: true
  });
  return transport;
}

export async function sendMail(message: OutgoingMail): Promise<void> {
  await mailer().sendMail({ from: config().MAIL_FROM, ...message });
}

export async function closeMailer(): Promise<void> {
  transport?.close();
  transport = undefined;
}
