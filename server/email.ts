import { ENV } from "./_core/env";

/**
 * Email notification system.
 *
 * The platform sends automated emails to submitters for:
 * 1. Approval notifications
 * 2. Rejection notifications
 * 3. Annual renewal reminders
 *
 * If no email API key is configured, falls back to logging and owner notification.
 */

const EMAIL_ENDPOINTS = [
  { name: "resend", apiKeyEnv: "RESEND_API_KEY", from: "noreply@egypt-eco-observatory.com" },
  { name: "sendgrid", apiKeyEnv: "SENDGRID_API_KEY", from: "noreply@egypt-eco-observatory.com" },
];

interface EmailConfig {
  name: string;
  apiKey: string;
  from: string;
}

function getEmailConfig(): EmailConfig | null {
  for (const ep of EMAIL_ENDPOINTS) {
    const apiKey = process.env[ep.apiKeyEnv];
    if (apiKey) {
      return { name: ep.name, apiKey, from: ep.from };
    }
  }
  return null;
}

async function sendViaResend(apiKey: string, from: string, to: string, subject: string, body: string): Promise<boolean> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text: body }),
    });

    if (response.ok) {
      console.log(`[Email] Resend: Sent to ${to}`);
      return true;
    } else {
      const detail = await response.text();
      console.warn(`[Email] Resend failed (${response.status}): ${detail}`);
      return false;
    }
  } catch (error) {
    console.error("[Email] Resend error:", error);
    return false;
  }
}

async function sendViaSendGrid(apiKey: string, from: string, to: string, subject: string, body: string): Promise<boolean> {
  try {
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: from },
        subject,
        content: [{ type: "text/plain", value: body }],
      }),
    });

    if (response.ok || response.status === 202) {
      console.log(`[Email] SendGrid: Sent to ${to}`);
      return true;
    } else {
      const detail = await response.text();
      console.warn(`[Email] SendGrid failed (${response.status}): ${detail}`);
      return false;
    }
  } catch (error) {
    console.error("[Email] SendGrid error:", error);
    return false;
  }
}

/**
 * Core email sending function
 */
export async function sendEmail(
  to: string,
  subject: string,
  body: string
): Promise<boolean> {
  const config = getEmailConfig();

  if (!config) {
    console.warn(`[Email] No email API key configured. Notification logged for: ${to} - ${subject}`);
    return false;
  }

  if (config.name === "resend") {
    return sendViaResend(config.apiKey, config.from, to, subject, body);
  } else if (config.name === "sendgrid") {
    return sendViaSendGrid(config.apiKey, config.from, to, subject, body);
  }

  return false;
}

/**
 * Send approval notification to submitter
 */
export async function sendApprovalEmail(
  orgName: string,
  orgType: string,
  submitterEmail: string
): Promise<void> {
  if (!submitterEmail) return;

  await sendEmail(
    submitterEmail,
    "Registration Approved - Egypt Eco Observatory",
    `Dear ${orgName},\n\nCongratulations! Your registration as a ${orgType} on the Egypt Climate & Environmental Ecosystem Observatory has been APPROVED.\n\nYour organization is now visible on the interactive map at the observatory page.\n\nKey details:\n- Status: Active\n- Listing valid for: 1 year from approval\n- Renewal reminder: You will be notified before expiry\n\nThank you for contributing to Egypt's environmental ecosystem.\n\nBest regards,\nEgypt Eco Observatory Team`
  );
}

/**
 * Send rejection notification to submitter
 */
export async function sendRejectionEmail(
  orgName: string,
  orgType: string,
  submitterEmail: string,
  reason?: string
): Promise<void> {
  if (!submitterEmail) return;

  const reasonText = reason ? `\n\nReason: ${reason}` : "";

  await sendEmail(
    submitterEmail,
    "Registration Rejected - Egypt Eco Observatory",
    `Dear ${orgName},\n\nWe regret to inform you that your registration as a ${orgType} on the Egypt Climate & Environmental Ecosystem Observatory has been REJECTED.${reasonText}\n\nYou may update your information and resubmit your application for review.\n\nBest regards,\nEgypt Eco Observatory Team`
  );
}

/**
 * Send annual renewal reminder to active entities
 */
export async function sendRenewalReminderEmail(
  orgName: string,
  orgType: string,
  submitterEmail: string,
  expiryDate: Date
): Promise<void> {
  if (!submitterEmail) return;

  await sendEmail(
    submitterEmail,
    "Annual Renewal Reminder - Egypt Eco Observatory",
    `Dear ${orgName},\n\nThis is an AUTOMATED reminder that your listing as a ${orgType} on the Egypt Climate & Environmental Ecosystem Observatory is approaching its annual renewal date.\n\nYour current listing expires on: ${expiryDate.toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })}\n\nTo remain visible on the map, please renew your listing before this date.\n\nYou can contact the observatory administrators to complete the renewal process.\n\nBest regards,\nEgypt Eco Observatory Team\n\n---\nThis is an automated notification. Do not reply to this email.`
  );
}
