import { Resend } from "resend";
import { monitorDownEmail } from "../templates/email/monitorDown";
import { monitorRecoveryEmail } from "../templates/email/monitorRecovery";
import { notificationTestEmail } from "../templates/email/notificationTest";
import { verifyEmail } from "../templates/email/verifyEmail";
import type { CloudflareBindings } from "../types/cloudflare";
import { createVerificationToken } from "../utils/emailVerification";

/** Returns false, without sending, if this address was sent a link in the last minute. */
export async function sendVerificationEmail(
  env: CloudflareBindings,
  user: { id: string; email: string },
): Promise<boolean> {
  const rateLimit = await env.EMAIL_RATE_LIMITER.limit({
    key: `verify:${user.email}`,
  });

  if (!rateLimit.success) {
    return false;
  }

  const token = await createVerificationToken(env.JWT_SECRET, user);
  const resend = new Resend(env.RESEND_API_KEY);

  const { error } = await resend.emails.send({
    from: "Monitorly <alerts@updates.monitorly.live>",
    to: user.email,
    subject: "Confirm your email for Monitorly",
    html: verifyEmail({
      verifyUrl: `${env.FRONTEND_URL}/verify-email?token=${token}`,
    }),
  });

  if (error) {
    throw new Error(error.message);
  }

  return true;
}

export async function sendTestEmail(
  env: CloudflareBindings,
  userEmail: string,
) {
  const resend = new Resend(env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: "Monitorly <alerts@updates.monitorly.live>",
    to: userEmail,
    subject: "Monitorly Test Email",
    html: notificationTestEmail({
      userEmail,
    }),
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function sendMonitorDownEmail(
  env: CloudflareBindings,
  userEmail: string,
  monitorName: string,
  monitorUrl: string,
) {
  const resend = new Resend(env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: "Monitorly <alerts@updates.monitorly.live>",
    to: userEmail,
    subject: `${monitorName} is DOWN`,
    html: monitorDownEmail({
      monitorName,
      monitorUrl,
    }),
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function sendMonitorRecoveryEmail(
  env: CloudflareBindings,
  userEmail: string,
  monitorName: string,
  monitorUrl: string,
) {
  const resend = new Resend(env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: "Monitorly <alerts@updates.monitorly.live>",
    to: userEmail,
    subject: `${monitorName} is back up`,
    html: monitorRecoveryEmail({
      monitorName,
      monitorUrl,
    }),
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
