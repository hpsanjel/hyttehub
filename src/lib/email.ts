import nodemailer from "nodemailer";

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASSWORD
  );
}

function getTransporter() {
  const port = Number.parseInt(process.env.SMTP_PORT || "587", 10);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });
}

function getAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderEmailTemplate(params: {
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin: 28px 0;">
           <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background-color:#244B3C;color:#F7F8F5;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;">
             ${escapeHtml(params.ctaLabel)}
           </a>
         </p>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#F7F8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#202923;">
  <div style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #DDE4DE;border-radius:12px;overflow:hidden;">
    <div style="background-color:#244B3C;padding:20px 28px;">
      <span style="color:#F7F8F5;font-size:20px;font-weight:700;letter-spacing:-0.02em;">HytteHub</span>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 16px;font-size:20px;color:#202923;">${escapeHtml(params.heading)}</h1>
      <div style="font-size:15px;line-height:1.6;color:#202923;">
        ${params.bodyHtml}
      </div>
      ${ctaBlock}
      <hr style="border:none;border-top:1px solid #EEF2EE;margin:28px 0 16px;" />
      <p style="margin:0;font-size:12px;color:#78827B;">
        ${escapeHtml(
          params.footerNote ??
            "You received this email from HytteHub. You can adjust email preferences in your account settings."
        )}
      </p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ delivered: boolean; error?: string }> {
  if (!isSmtpConfigured()) {
    console.warn(
      `[HytteHub Email] SMTP not configured; skipped sending email to ${options.to} (${options.subject})`
    );
    return { delivered: false, error: "SMTP not configured" };
  }

  try {
    const transporter = getTransporter();
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@hyttehub.app";
    const fromName = process.env.SMTP_FROM_NAME || "HytteHub";

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
    return { delivered: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown SMTP error";
    console.error("[HytteHub Email] Delivery failed:", message);
    return { delivered: false, error: message };
  }
}

export async function sendVerificationEmail(
  to: string,
  name: string,
  token: string
): Promise<{ delivered: boolean; error?: string }> {
  const verifyUrl = `${getAppUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const html = renderEmailTemplate({
    heading: "Verify your HytteHub email",
    bodyHtml: `<p>Hi ${escapeHtml(name)},</p><p>Welcome to HytteHub! Please verify your email address to activate all collaboration features.</p>`,
    ctaLabel: "Verify Email",
    ctaUrl: verifyUrl,
  });
  return sendEmail({
    to,
    subject: "Verify your HytteHub account",
    html,
    text: `Hi ${name}, verify your HytteHub email at: ${verifyUrl}`,
  });
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  token: string
): Promise<{ delivered: boolean; error?: string }> {
  const resetUrl = `${getAppUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const html = renderEmailTemplate({
    heading: "Reset your password",
    bodyHtml: `<p>Hi ${escapeHtml(name)},</p><p>We received a request to reset your HytteHub password. This link expires in 1 hour.</p>`,
    ctaLabel: "Reset Password",
    ctaUrl: resetUrl,
    footerNote: "If you did not request a password reset, you can safely ignore this email.",
  });
  return sendEmail({
    to,
    subject: "HytteHub password reset",
    html,
    text: `Hi ${name}, reset your HytteHub password at: ${resetUrl}`,
  });
}

export async function sendInvitationEmail(params: {
  to: string;
  tripName: string;
  inviterName: string;
  role: string;
  token: string;
}): Promise<{ delivered: boolean; error?: string }> {
  const inviteUrl = `${getAppUrl()}/invite/${encodeURIComponent(params.token)}`;
  const html = renderEmailTemplate({
    heading: `You're invited to ${params.tripName}`,
    bodyHtml: `<p>${escapeHtml(params.inviterName)} invited you to collaborate on <strong>${escapeHtml(params.tripName)}</strong> as a <strong>${escapeHtml(params.role)}</strong>.</p><p>Join the shared workspace to plan meals, vote on polls, manage shopping lists, and split expenses.</p>`,
    ctaLabel: "Accept Invitation",
    ctaUrl: inviteUrl,
  });
  return sendEmail({
    to: params.to,
    subject: `${params.inviterName} invited you to ${params.tripName} on HytteHub`,
    html,
    text: `${params.inviterName} invited you to ${params.tripName} (${params.role}). Accept here: ${inviteUrl}`,
  });
}

export async function sendActivityNotificationEmail(params: {
  to: string;
  recipientName: string;
  title: string;
  message: string;
  link: string;
}): Promise<{ delivered: boolean; error?: string }> {
  const fullUrl = `${getAppUrl()}${params.link}`;
  const html = renderEmailTemplate({
    heading: params.title,
    bodyHtml: `<p>Hi ${escapeHtml(params.recipientName)},</p><p>${escapeHtml(params.message)}</p>`,
    ctaLabel: "Open in HytteHub",
    ctaUrl: fullUrl,
  });
  return sendEmail({
    to: params.to,
    subject: `[HytteHub] ${params.title}`,
    html,
    text: `${params.title}\n\n${params.message}\n\nOpen: ${fullUrl}`,
  });
}
