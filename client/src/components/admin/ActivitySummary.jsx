import { formatNumber, t, useLocale } from "../../i18n/locale.js";
import { Chat, MessageCircleMore, Users, Wifi } from "../../icons/lucide.js";
import Tooltip from "../common/Tooltip.jsx";

const metrics = [
  { key: "totalUsers", label: "Total Users", Icon: Users },
  { key: "onlineUsers", label: "Online Users", Icon: Wifi, hint: "Users currently active (seen in the last 30 seconds)" },
  { key: "totalChats", label: "Groups and channels", Icon: Chat },
  { key: "messagesLast24h", label: "Messages (24h)", Icon: MessageCircleMore, hint: "Messages sent in the last 24 hours" },
];

export default function ActivitySummary({ stats, loading }) {
  useLocale();
  if (!loading && stats?.totalUsers == null) {
    return <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{t("Statistics unavailable. Please try again.")}</p>;
  }
  return (
    <dl aria-label={t("Chat activity")} aria-busy={loading}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 dark:border-white/10 dark:bg-white/10 lg:grid-cols-4">
      {metrics.map(({ key, label, Icon, hint }) => (
        <div key={key} className="flex min-w-0 flex-col justify-between gap-2 bg-white p-3 dark:bg-slate-950 sm:p-5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 sm:text-sm">
            <Icon size={16} aria-hidden="true" className={key === "onlineUsers" ? "shrink-0 text-accent-700 dark:text-accent-400" : "shrink-0 text-slate-400"} />
            <Tooltip label={t(hint)}><span>{t(label)}</span></Tooltip>
          </dt>
          <dd className="break-words text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50 sm:text-2xl">
            {stats?.[key] == null ? "—" : formatNumber(stats[key])}
          </dd>
        </div>
      ))}
    </dl>
  );
}
