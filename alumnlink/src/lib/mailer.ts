import 'server-only';
/**
 * FILE: src/lib/mailer.ts
 * PURPOSE: Nodemailer SMTP transport (owner's own mailbox) + invite and receipt email templates.
 * TYPE: lib
 * CALLED BY: app/api/invites/create/route.ts → POST, lib/payments/complete.ts → markDonationPaid
 * CALLS: nodemailer, lib/env → serverEnv
 * EXPORTS: sendMail({to,subject,html,text}), inviteEmail({...}), receiptEmail({...}), isMailConfigured()
 * CONTROL FLOW: 1. lazy transport from SMTP_* → 2. sendMail → 3. throws clear error if SMTP not configured
 * SIZE: small
 */
import nodemailer, { type Transporter } from 'nodemailer';
import { serverEnv } from '@/lib/env';

let transport: Transporter | null = null;

export function isMailConfigured(): boolean {
  const e = serverEnv();
  return Boolean(e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS);
}

function getTransport(): Transporter {
  if (!isMailConfigured()) throw new Error('SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS).');
  if (!transport) {
    const e = serverEnv();
    transport = nodemailer.createTransport({
      host: e.SMTP_HOST, port: e.SMTP_PORT, secure: e.SMTP_PORT === 465, auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
      // AL-10: a hung SMTP server must not hold a request open.
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
    });
  }
  return transport;
}

export async function sendMail(msg: { to: string; subject: string; html: string; text: string }): Promise<void> {
  await getTransport().sendMail({ from: serverEnv().SMTP_FROM, ...msg });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

function layout(title: string, body: string): string {
  return `<div style="font-family:Inter,Arial,sans-serif;background:#f8f9ff;padding:32px"><div style="max-width:520px;margin:auto;background:#fff;border:1px solid #c5c6ce;border-radius:8px;padding:28px">
<div style="font-weight:700;color:#000a24;font-size:18px;margin-bottom:16px">AlumnLink</div><h2 style="color:#0b1c30;font-size:20px;margin:0 0 12px">${esc(title)}</h2>${body}
<p style="color:#75777e;font-size:12px;margin-top:24px">You received this because someone used your email on AlumnLink.</p></div></div>`;
}

export function inviteEmail(p: { inviter: string; roleLabel: string; scope: string; link: string }) {
  const subject = `You're invited to AlumnLink as ${p.roleLabel}`;
  const html = layout(subject, `<p style="color:#45464d;font-size:14px;line-height:20px">${esc(p.inviter)} invited you to join <b>${esc(p.scope)}</b> as <b>${esc(p.roleLabel)}</b>.</p>
<p><a href="${esc(p.link)}" style="display:inline-block;background:#000a24;color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none;font-size:14px">Accept invite</a></p>
<p style="color:#75777e;font-size:12px">Sign in with Google using this same email address. The link expires in 7 days.</p>`);
  return { subject, html, text: `${p.inviter} invited you to ${p.scope} as ${p.roleLabel}. Accept: ${p.link}` };
}

export function receiptEmail(p: { name: string; amount: string; college: string; reference: string; date: string }) {
  const subject = `Thank you for your donation of ${p.amount}`;
  const html = layout(subject, `<p style="color:#45464d;font-size:14px;line-height:20px">Dear ${esc(p.name)}, we received your contribution to <b>${esc(p.college)}</b>.</p>
<table style="font-size:14px;color:#0b1c30"><tr><td style="padding:4px 12px 4px 0">Amount</td><td><b>${esc(p.amount)}</b></td></tr>
<tr><td style="padding:4px 12px 4px 0">Reference</td><td>${esc(p.reference)}</td></tr><tr><td style="padding:4px 12px 4px 0">Date</td><td>${esc(p.date)}</td></tr></table>`);
  return { subject, html, text: `Received ${p.amount} for ${p.college}. Ref ${p.reference} on ${p.date}.` };
}
