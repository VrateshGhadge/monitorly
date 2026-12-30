import { useEffect, useState } from "react";
import { getCurrentUser, resendVerificationEmail } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../lib/api";
import Button from "../ui/Button";

/** Shown until the user confirms their email, because alerts aren't emailed before that. */
export default function VerifyEmailBanner() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [checked, setChecked] = useState(false);
  const [sending, setSending] = useState(false);

  // Sessions saved before this existed have no emailVerified; those accounts are confirmed.
  const unverified = user?.emailVerified === false;

  // The link may have been opened in another tab or on a phone, so ask again
  // whenever the user comes back to this one.
  useEffect(() => {
    if (!unverified) return;

    const refresh = async () => {
      if (document.visibilityState !== "visible") return;

      try {
        updateUser(await getCurrentUser());
      } catch {
        // Keep showing the banner; the next visit to this tab tries again.
      } finally {
        setChecked(true);
      }
    };

    refresh();
    document.addEventListener("visibilitychange", refresh);

    return () => document.removeEventListener("visibilitychange", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unverified]);

  if (!unverified || !checked) return null;

  const handleResend = async () => {
    try {
      setSending(true);
      showToast(await resendVerificationEmail());
    } catch (error) {
      showToast(
        getErrorMessage(error, "Couldn't send the email. Please try again."),
        "error",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#5c3d1a] bg-panel px-4 py-3 light:bg-white"
    >
      <p className="m-0 min-w-0 text-[12.5px] text-muted">
        <b className="font-semibold text-warning">Confirm your email.</b> We
        sent a link to <span className="break-all">{user?.email}</span>. You
        won't get alert emails until you open it.
      </p>
      <Button
        size="sm"
        variant="outline"
        loading={sending}
        onClick={handleResend}
      >
        Resend email
      </Button>
    </div>
  );
}
