import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../../api/auth";
import AuthLayout from "../../components/auth/AuthLayout";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../lib/api";

/** Opened from the link in the confirmation email. */
export default function VerifyEmailPage() {
  const { isAuthenticated } = useAuth();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [status, setStatus] = useState<"checking" | "confirmed" | "failed">(
    "checking",
  );
  const [error, setError] = useState("");

  useEffect(() => {
    verifyEmail(token)
      .then(() => setStatus("confirmed"))
      .catch((err) => {
        setError(
          getErrorMessage(err, "Something went wrong. Please try again."),
        );
        setStatus("failed");
      });
  }, [token]);

  const { title, text } = {
    checking: { title: "Confirming your email…", text: "One moment." },
    confirmed: {
      title: "Email confirmed",
      text: "You'll now get an email when a monitor goes down or recovers.",
    },
    failed: {
      title: "We couldn't confirm your email",
      text: `${error} You can send a new link from your dashboard.`,
    },
  }[status];

  return (
    <AuthLayout>
      <div role="status">
        <h1 className="mt-0 mb-1.5 text-[24px] tracking-[-0.9px] [@media(max-width:520px)]:text-[22px]">
          {title}
        </h1>
        <p className="m-0 text-[13.5px] text-muted">{text}</p>
      </div>

      {status !== "checking" && (
        <Link
          className="mt-[22px] inline-block text-[13px] font-semibold text-brand"
          to={isAuthenticated ? "/dashboard" : "/signin"}
        >
          {isAuthenticated ? "Go to dashboard" : "Sign in"}
        </Link>
      )}
    </AuthLayout>
  );
}
