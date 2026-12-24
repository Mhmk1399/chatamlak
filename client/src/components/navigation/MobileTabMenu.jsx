import { t as localize, useLocale as useAppLocale } from "../../i18n/locale.js";
import { Chat, Phone, Settings } from "../../icons/lucide.js";

export default function MobileTabMenu({ hidden, mobileTab, onChats, onCalls, onSettings }) {
  useAppLocale();
  const tabs = [
    ["calls", localize("Calls"), Phone, onCalls],
    ["chats", localize("Chats"), Chat, onChats],
    ["settings", localize("Settings"), Settings, onSettings],
  ];

  return (
    <nav
      aria-label={localize("Navigation")}
      className={`ouj-mobile-tabs absolute inset-x-0 bottom-0 z-10 md:hidden ${hidden ? "hidden" : ""}`}
    >
      <div className="ouj-floating-glass ouj-list-dock" data-tab={mobileTab}>
        {tabs.map(([key, title, Icon, onClick]) => (
          <button
            key={key}
            type="button"
            aria-current={mobileTab === key ? "page" : undefined}
            onClick={onClick}
            className="relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold"
          >
            <Icon size={22} strokeWidth={mobileTab === key ? 2.2 : 1.8} aria-hidden="true" />
            <span className="max-w-full truncate">{title}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
