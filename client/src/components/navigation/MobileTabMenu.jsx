import { t as localize, useLocale as useAppLocale } from "../../i18n/locale.js";
import { Chat, Phone, Settings } from "../../icons/lucide.js";

export default function MobileTabMenu({
  hidden,
  mobileTab,
  onChats,
  onCalls,
  onSettings,
}) {
  useAppLocale();
  return (
    <nav aria-label={localize("Navigation")} className={"ouj-mobile-tabs absolute inset-x-0 bottom-0 z-10 md:hidden " + (hidden ? "hidden" : "")}>
      <div className="flex items-center justify-around gap-1">
        <button
          type="button"
          aria-current={mobileTab === "calls" ? "page" : undefined}
          onClick={onCalls}
          className={`relative flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold transition ${
            mobileTab === "calls"
              ? "text-brand-800 dark:text-brand-100"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {mobileTab === "calls" ? (
            <span className="absolute inset-0 rounded-2xl bg-brand-50 dark:bg-brand-500/20" />
          ) : null}
          <span className="relative z-10">
            <Phone className="icon-anim-bob" />
          </span>
          <span className="relative z-10">{localize("Calls")}</span>
        </button>
        <button
          type="button"
          aria-current={mobileTab === "chats" ? "page" : undefined}
          onClick={onChats}
          className={`relative flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold transition ${
            mobileTab === "chats"
              ? "text-brand-800 dark:text-brand-100"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {mobileTab === "chats" ? (
            <span className="absolute inset-0 rounded-2xl bg-brand-50 dark:bg-brand-500/20" />
          ) : null}
          <span className="relative z-10">
            <Chat className="icon-anim-bob" />
          </span>
          <span className="relative z-10">{localize("Chats")}</span>
        </button>
        <button
          type="button"
          aria-current={mobileTab === "settings" ? "page" : undefined}
          onClick={onSettings}
          className={`relative flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold transition ${
            mobileTab === "settings"
              ? "text-brand-800 dark:text-brand-100"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {mobileTab === "settings" ? (
            <span className="absolute inset-0 rounded-2xl bg-brand-50 dark:bg-brand-500/20" />
          ) : null}
          <span className="relative z-10">
            <Settings className="icon-anim-spin-dir" />
          </span>
          <span className="relative z-10">{localize("Settings")}</span>
        </button>
      </div>
    </nav>
  );
}
