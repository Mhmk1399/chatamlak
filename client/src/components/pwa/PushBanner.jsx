import { useEffect, useState } from "react";
import { t } from "../../i18n/locale.js";
import { normalizeUuid } from "../../utils/uuidUtils.js";
import { NOTIFICATIONS_ENABLED_KEY } from "../../utils/chatPageConstants.js";

export default function PushBanner({ accountId }) {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    function receive({ data }) {
      if (data?.type !== "OUJ_FOREGROUND_PUSH" || String(data.accountId) !== String(accountId)
        || document.visibilityState === "hidden" || localStorage.getItem(NOTIFICATIONS_ENABLED_KEY) === "0") return;
      setNotice({ title: data.title, body: data.body, chatId: normalizeUuid(data.chatId) });
    }
    worker.addEventListener("message", receive);
    return () => worker.removeEventListener("message", receive);
  }, [accountId]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6500);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  const text = <><strong className="block truncate">{notice.title}</strong><span dir="auto" className="block truncate text-sm">{notice.body}</span></>;
  return (
    <aside role="status" aria-live="polite" className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+12px)] z-[1200] mx-auto flex max-w-sm items-center gap-2 rounded-2xl bg-white p-2 text-gray-900 shadow-xl ring-1 ring-purple-500/25 dark:bg-[#21182d] dark:text-white">
      <img src="/ouj-icons/icon-192.png" width="38" height="38" alt="" className="rounded-xl" />
      {notice.chatId
        ? <a className="min-w-0 flex-1 py-1" href={`/chat?chatId=${encodeURIComponent(notice.chatId)}`}>{text}</a>
        : <div className="min-w-0 flex-1">{text}</div>}
      <button type="button" className="size-11 shrink-0 rounded-full text-xl" aria-label={t("Close")} onClick={() => setNotice(null)}>×</button>
    </aside>
  );
}
