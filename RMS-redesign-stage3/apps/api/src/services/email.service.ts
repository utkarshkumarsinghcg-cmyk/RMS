import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /**
   * The single action link in the message (reset / invite). It is NEVER logged
   * unless EMAIL_CONSOLE_SHOW_LINKS=true outside production.
   */
  link?: string;
}

export interface EmailResult {
  delivered: boolean;
  transport: 'console' | 'smtp';
}

/** u***@example.com — enough to debug, not enough to leak the address in logs. */
export function maskEmail(address: string): string {
  const [local, domain] = address.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let smtpTransport: Transporter | null = null;

function getSmtpTransport(): Transporter {
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE === 'true',
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return smtpTransport;
}

export class EmailService {
  /** Test seam: inject any nodemailer transport (e.g. jsonTransport). */
  public static __setTransportForTests(transport: Transporter | null) {
    smtpTransport = transport;
  }

  /**
   * Deliver one message. Never throws: a mail failure must not break the
   * business action that triggered it. The caller learns the outcome from the result.
   */
  public static async send(message: EmailMessage): Promise<EmailResult> {
    if (env.EMAIL_TRANSPORT === 'smtp') {
      try {
        await getSmtpTransport().sendMail({
          from: env.EMAIL_FROM,
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html,
        });
        return { delivered: true, transport: 'smtp' };
      } catch (err: any) {
        // Log the failure class only; never the message body, link or credentials.
        console.error(`[email] SMTP delivery to ${maskEmail(message.to)} failed: ${err?.code || err?.name || 'error'}`);
        return { delivered: false, transport: 'smtp' };
      }
    }

    // Console fallback: nothing leaves the process.
    const showLink = env.EMAIL_CONSOLE_SHOW_LINKS === 'true' && env.NODE_ENV !== 'production' && message.link;
    console.info(
      `[email:console] not sent (EMAIL_TRANSPORT=console) to=${maskEmail(message.to)} subject="${message.subject}"` +
        (showLink ? ` link=${message.link}` : '')
    );
    return { delivered: false, transport: 'console' };
  }

  /** Fire-and-forget. Keeps request latency (and enumeration-safe timing) independent of mail delivery. */
  public static sendInBackground(message: EmailMessage): void {
    void this.send(message).catch(() => undefined);
  }
}

/* ---------------------------- templates ---------------------------- */

function layout(title: string, bodyHtml: string, link: string, cta: string): string {
  return `<!doctype html><html><body style="margin:0;background:#FAF9F7;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1C1917">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:12px;padding:32px">
<tr><td><p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#65337F;letter-spacing:.04em">RMS</p>
<h1 style="margin:0 0 16px;font-size:20px">${escapeHtml(title)}</h1>
${bodyHtml}
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#65337F;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${escapeHtml(cta)}</a></p>
<p style="margin:0;font-size:12px;color:#57534E">If the button doesn't work, copy this link into your browser:<br><span style="word-break:break-all">${escapeHtml(link)}</span></p>
</td></tr></table></td></tr></table></body></html>`;
}

export function passwordResetEmail(to: string, name: string | undefined, link: string): EmailMessage {
  const greeting = name ? `Hi ${name},` : 'Hi,';
  return {
    to,
    subject: 'Reset your RMS password',
    link,
    text: `${greeting}\n\nWe received a request to reset your RMS password. Use this link within 1 hour:\n${link}\n\nIf you didn't ask for this, you can ignore this email — your password won't change.`,
    html: layout(
      'Reset your password',
      `<p style="margin:0 0 8px">${escapeHtml(greeting)}</p><p style="margin:0">We received a request to reset your RMS password. This link works for 1 hour. If you didn't ask for this, ignore this email and your password stays the same.</p>`,
      link,
      'Choose a new password'
    ),
  };
}

export function staffInviteEmail(
  to: string,
  opts: { name?: string; businessName: string; role: string; link: string }
): EmailMessage {
  const role = opts.role.replace(/_/g, ' ');
  const greeting = opts.name ? `Hi ${opts.name},` : 'Hi,';
  return {
    to,
    subject: `You're invited to ${opts.businessName} on RMS`,
    link: opts.link,
    text: `${greeting}\n\nYou've been invited to join ${opts.businessName} on RMS as ${role}. Set your password to get started:\n${opts.link}`,
    html: layout(
      `Join ${opts.businessName}`,
      `<p style="margin:0 0 8px">${escapeHtml(greeting)}</p><p style="margin:0">You've been invited to join <strong>${escapeHtml(opts.businessName)}</strong> on RMS as <strong>${escapeHtml(role)}</strong>. Set your password to get started.</p>`,
      opts.link,
      'Accept invitation'
    ),
  };
}
