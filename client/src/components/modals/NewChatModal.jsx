import { createPortal } from "react-dom";
import { useRef, useState } from "react";
import { t, tError, useLocale } from "../../i18n/locale.js";
import { Close, Megaphone, Search, Users } from "../../icons/lucide.js";
import { useFocusTrap } from "../../hooks/useFocusTrap.js";
import StaffList from "./StaffList.jsx";

export default function NewChatModal({
  open, newChatUsername, setNewChatUsername, newChatError, setNewChatError,
  directory, startDirectMessage, onComposeGroup, onClose,
}) {
  useLocale();
  const dialogRef = useRef(null);
  const [busy, setBusy] = useState(false);
  useFocusTrap(dialogRef, open);
  if (!open || typeof document === "undefined") return null;

  const start = async person => {
    if (busy) return;
    setBusy(true);
    try { await startDirectMessage(person); } finally { setBusy(false); }
  };
  return createPortal(
    <div className="ouj-modal-frame fixed inset-0 z-320 flex items-center justify-center bg-black/40 px-6"
      onClick={event => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="new-chat-modal-title"
        onKeyDown={event => { if (!busy && event.key === "Escape") { event.stopPropagation(); onClose(); } }}
        className="ouj-compose-sheet flex w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white text-slate-900 shadow-xl dark:bg-slate-900 dark:text-slate-100">
        <header className="flex items-center justify-between px-4 pt-3">
          <h2 id="new-chat-modal-title" className="text-lg font-bold">{t("New chat")}</h2>
          <button type="button" className="ouj-icon-button" aria-label={t("Close")} onClick={onClose} disabled={busy}><Close size={20} /></button>
        </header>
        <div className="mx-4 mt-2 flex items-center gap-2 rounded-full bg-slate-100 px-3 text-slate-500 dark:bg-slate-800 dark:text-slate-300 focus-within:ring-2 focus-within:ring-brand-400">
          <Search size={19} />
          <input type="search" dir="auto" className="min-h-11 w-0 flex-1 bg-transparent text-base text-slate-900 outline-none dark:text-white"
            aria-label={t("Search colleagues")} placeholder={t("Search colleagues")} maxLength={64}
            value={newChatUsername} onChange={event => { setNewChatUsername(event.target.value); setNewChatError(""); }} />
        </div>
        {!newChatUsername && <div className="grid grid-cols-2 gap-2 px-4 py-2">
          {[["group", Users, "New group"], ["channel", Megaphone, "New channel"]].map(([key, Icon, text]) =>
            <button type="button" key={key} disabled={busy} onClick={() => onComposeGroup(key)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-200 dark:hover:bg-brand-500/10">
              <Icon size={20} />{t(text)}
            </button>)}
        </div>}
        <h3 className="mt-1 bg-slate-100 px-5 py-2 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t("Ouj colleagues")}</h3>
        <StaffList className="min-h-0 flex-1 px-2 py-1" directory={directory} onPick={start} disabled={busy} />
        {newChatError && <p role="alert" className="px-4 py-3 text-sm text-rose-600 dark:text-rose-300">{tError(newChatError)}</p>}
      </div>
    </div>, document.body);
}
