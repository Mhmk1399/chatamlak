import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Chat, Refresh, Users } from "../../icons/lucide.js";
import { formatNumber, t, useLocale } from "../../i18n/locale.js";
import { api, fmtBytes, fmtUptime } from "./adminShared.js";
import ActivitySummary from "./ActivitySummary.jsx";
import Tooltip from "../common/Tooltip.jsx";

const additionalStats = [
  ["newUsers7d", "New Users (7d)", "Users registered in the last 7 days"],
  ["bannedUsers", "Banned"],
  ["groupChats", "Total Groups"],
  ["channelChats", "Total Channels"],
  ["totalMessages", "Total Messages"],
  ["totalFiles", "Uploaded Files", "Total media/files attached to messages"],
  ["pushSubscriptions", "Push Devices", "Registered web-push notification subscriptions"],
  ["totalSessions", "Active Sessions"],
];

function Resource({ label, used, total, detail }) {
  const valid = Number.isFinite(used) && total > 0;
  const percent = valid ? Math.min(100, Math.max(0, Math.round(100 * used / total))) : 0;
  const fill = percent > 85 ? "bg-rose-500" : percent > 65 ? "bg-amber-500" : "bg-accent-600";
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>{label}</span>
        <span className="text-xs tabular-nums">{valid ? formatNumber(percent / 100, { style: "percent" }) : "—"}</span>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
        <div className={`h-full rounded-full motion-safe:transition-[width] ${fill}`} style={{ width: percent + "%" }} />
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {valid ? detail ?? `${fmtBytes(used)} / ${fmtBytes(total)}` : t("Unavailable")}
      </p>
    </div>
  );
}

// Mounted only after the manager explicitly requests technical details.
const Resources = forwardRef(function Resources(_, ref) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const refresh = useCallback(async () => {
    if (inFlight.current || document.visibilityState === "hidden") return;
    inFlight.current = true;
    try {
      const result = await api.get("/api/admin/system");
      if (!result?.memory) throw new Error();
      setData(result);
      setFailed(false);
    } catch { setFailed(true); }
    finally { inFlight.current = false; }
  }, []);
  useImperativeHandle(ref, () => ({ refresh }), [refresh]);
  useEffect(() => {
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [refresh]);

  const { memory, storage, loadAvg, cpuCount } = data ?? {};
  return (
    <section className="space-y-4 border-t border-slate-200 pt-4 dark:border-white/10">
      <h3 className="font-semibold">{t("Resources")}</h3>
      {failed && <p role="status" className="text-sm text-rose-600 dark:text-rose-300">{t("Server resources unavailable.")}</p>}
      {!data && !failed && <p role="status" className="text-sm">{t("Loading…")}</p>}
      {data && <>
        <div className="grid gap-5 sm:grid-cols-2">
          <Resource label={t("CPU Load")} used={loadAvg?.[0]} total={cpuCount}
            detail={t(cpuCount === 1 ? "{load} avg · {count} core" : "{load} avg · {count} cores", {
              load: formatNumber(loadAvg?.[0], { maximumFractionDigits: 2 }), count: cpuCount,
            })} />
          <Resource label={t("App Memory")} used={memory.heapUsed} total={memory.heapTotal} />
          <Resource label={t("System Memory")} used={memory.systemUsed} total={memory.systemTotal} />
          <Resource label={t("Disk Storage")} used={storage?.diskUsedBytes} total={storage?.diskTotalBytes} />
        </div>
        <dl className="grid gap-3 text-xs sm:grid-cols-3">
          {[
            ["Database Size", fmtBytes(storage?.dbSizeBytes), "Database storage size"],
            ["Process RSS", fmtBytes(memory.rss), "Total RAM used by the server process (Resident Set Size)"],
            ["Uptime", fmtUptime(data.uptime)],
          ].map(([label, value, hint]) => (
            <div key={label} className="flex flex-wrap justify-between gap-2 sm:flex-col">
              <dt className="text-slate-500 dark:text-slate-400"><Tooltip label={t(hint)}><span>{t(label)}</span></Tooltip></dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </>}
    </section>
  );
});

const DashboardTab = forwardRef(function DashboardTab({ stats, loading, onNavigate, onStatsChange }, ref) {
  useLocale();
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const resources = useRef(null);
  const refreshResources = useCallback(() => resources.current?.refresh(), []);
  useImperativeHandle(ref, () => ({ refresh: refreshResources }), [refreshResources]);
  const actions = [
    { id: "users", title: t("Manage users"), Icon: Users, hint: stats?.newUsers7d != null && t("{count} new in the last 7 days", { count: stats.newUsers7d }) },
    { id: "chats", title: t("Manage chats"), Icon: Chat, hint: stats?.groupChats != null && stats?.channelChats != null && t("{groups} groups · {channels} channels", { groups: stats.groupChats, channels: stats.channelChats }) },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4 text-slate-800 dark:text-slate-100 sm:space-y-5">
      <section aria-labelledby={detailsId + "-title"}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id={detailsId + "-title"} className="text-base font-bold">{t("Chat activity")}</h2>
          <Tooltip label={t("Refresh statistics")}>
            <button type="button" aria-label={t("Refresh statistics")} disabled={loading}
              onClick={() => { onStatsChange(); refreshResources(); }}
              className="inline-flex size-11 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-white/10">
              <Refresh size={17} className={loading ? "motion-safe:animate-spin" : ""} />
            </button>
          </Tooltip>
        </div>
        <ActivitySummary stats={stats} loading={loading} />
      </section>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-4">
        {actions.map(({ id, title, hint, Icon }) => (
          <button type="button" key={id} onClick={() => onNavigate(id)}
            className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-start transition-colors hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-slate-950 dark:hover:border-brand-400 sm:p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"><Icon size={21} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{title}</span>
              {hint && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
            </span>
            <ChevronRight className="size-4 shrink-0 text-slate-400 group-hover:text-brand-500" />
          </button>
        ))}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950">
        <h2>
          <button type="button" onClick={() => setExpanded(open => !open)} aria-expanded={expanded} aria-controls={detailsId}
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-start text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5">
            {t("More statistics and server resources")}
            <ChevronDown size={16} className={`shrink-0 motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        </h2>
        <div id={detailsId} hidden={!expanded} className="space-y-5 p-4 pt-2">
          {expanded && <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {additionalStats.map(([key, label, hint]) => (
                <div key={key} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-white/5">
                  <dt className="text-xs leading-5 text-slate-600 dark:text-slate-400">
                    <Tooltip label={t(hint)}><span>{t(label)}</span></Tooltip>
                  </dt>
                  <dd className="mt-1 text-base font-semibold tabular-nums">{stats?.[key] == null ? "—" : formatNumber(stats[key])}</dd>
                </div>
              ))}
            </dl>
            <Resources ref={resources} />
          </>}
        </div>
      </section>
    </div>
  );
});
export default DashboardTab;
