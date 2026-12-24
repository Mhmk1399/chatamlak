import { useRef, useState } from "react";
import { tError } from "../../i18n/locale.js";

// Keep the confirmation open on failure. A declined request must not look successful.
export function useAdminConfirmation() {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  const close = () => {
    if (submitting.current) return;
    setError("");
    setPending(null);
  };
  async function submit(request, onSaved) {
    if (submitting.current || !pending) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await request();
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const reason = data?.error?.message || data?.message || data?.error;
        setError(typeof reason === "string" && reason ? reason : "Unable to complete this operation.");
        return;
      }
    } catch {
      setError("Unable to complete this operation.");
      return;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
    close();
    onSaved();
  }
  return { pending, setPending, submit, dialogProps: { busy, error: tError(error), onClose: close } };
}
