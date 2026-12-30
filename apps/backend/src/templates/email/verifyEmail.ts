import { escapeHtml } from "../../utils/html";
import { emailLayout } from "./emailLayout";

interface VerifyEmailProps {
  verifyUrl: string;
}

// The user's name is left out on purpose: anyone can sign up with someone
// else's address, so nothing they typed should reach that person's inbox.
export function verifyEmail({ verifyUrl }: VerifyEmailProps) {
  const content = `
    <!-- Heading -->
    <h1 style="
      margin: 0 0 12px;
      font-size: 28px;
      line-height: 1.25;
      letter-spacing: -0.7px;
      color: #171b20;
    ">
      Confirm your email
    </h1>

    <p style="
      margin: 0 0 28px;
      font-size: 15px;
      line-height: 1.7;
      color: #68717b;
    ">
      Confirm this address to start getting emails when your monitors go down
      or recover.
    </p>

    <!-- CTA -->
    <a
      href="${escapeHtml(verifyUrl)}"
      style="
        display: inline-block;
        padding: 12px 18px;
        background: #171b20;
        color: #ffffff;
        text-decoration: none;
        border-radius: 7px;
        font-size: 14px;
        font-weight: 600;
      "
    >
      Confirm email
    </a>

    <p style="
      margin: 24px 0 0;
      font-size: 13px;
      line-height: 1.6;
      color: #8a929b;
    ">
      This link works for 24 hours. If you didn't sign up for Monitorly, you can
      ignore this email and you won't get any alerts.
    </p>
  `;

  return emailLayout({
    content,
    footerNote:
      "You're receiving this email because this address was used to sign up for Monitorly.",
  });
}
