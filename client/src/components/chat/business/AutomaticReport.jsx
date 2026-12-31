import { useEffect, useRef, useState } from "react";
import { fetchReportRoster } from "../../../api/businessCards.js";
import { t, useLocale } from "../../../i18n/locale.js";
import { CalendarDays, LoaderCircle, Send, User, Users } from "../../../icons/lucide.js";
import { staffRoles } from "../../../utils/staffRoles.js";
import DynamicSelect from "../../common/DynamicSelect.jsx";
import { toolButton } from "../tools/toolStyles.js";
import { periodLabel, reportOptions } from "./activityReport.js";
import "./automatic-report.css";

function reportError(status, sending) {
  if (status === 401) return "Sign in with your Ouj Melk account to open work reports.";
  if (status === 403) return sending ? "You cannot share this report in this chat." : "You do not have access to work reports.";
  return sending ? "Report delivery was not confirmed. Try again." : "Could not load your team. Try again.";
}

export default function AutomaticReport({ onShare, sharing, setSharing }) {
  useLocale();
  const [roster, setRoster] = useState(null);
  const [request, setRequest] = useState({ cursor: null });
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [value, setValue] = useState("self");
  const [days, setDays] = useState(1);
  const sending = useRef(false);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetchReportRoster(request.cursor, signal).then(page => {
      if (signal.aborted) return;
      setRoster(previous => {
        if (!request.cursor || !previous || previous.self.id !== page.self.id) return page;
        const members = new Map([...previous.members, ...page.members].map(person => [person.id, person]));
        return { ...page, members: [...members.values()], paged: true };
      });
      setRequest(null);
    }).catch(error => {
      if (!signal.aborted) setLoadError(reportError(error.status, false));
    });
    return () => controller.abort();
  }, [request]);

  const options = roster ? reportOptions(roster) : [];
  const selected = options.find(option => option.value === value);
  async function send() {
    if (!selected || sending.current) return;
    sending.current = true;
    setSharing(true);
    setSendError("");
    const { scope, memberId, role } = selected;
    try {
      await onShare({ activityReportRef: { days, scope, ...(memberId && { memberId }), ...(role && { role }) } });
    } catch (error) {
      setSendError(reportError(error.status, true));
    } finally {
      sending.current = false;
      setSharing(false);
    }
  }

  return <section className="automatic-report" aria-label={t("Automatic report")}>
    {roster && <div className="grid gap-2">
      {roster.members.length ? <>
        <p className="report-field"><Users size={17} aria-hidden="true" />{t("Whose activity?")}</p>
        <DynamicSelect options={options} value={value} label={t("Whose activity?")} disabled={sharing}
          onChange={next => { setValue(next); setSendError(""); }} />
      </> : <div className="report-field">
        <User size={18} aria-hidden="true" /><bdi>{roster.self.name}</bdi>
        <span className="text-xs font-normal">{t(staffRoles[roster.self.role])}</span>
      </div>}
      {roster.nextCursor && !request && <button type="button" className={toolButton} disabled={sharing}
        onClick={() => setRequest({ cursor: roster.nextCursor })}>{t("Load more colleagues")}</button>}
    </div>}
    {loadError ? <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="alert">{t(loadError)}</p>
      <button type="button" className={toolButton} onClick={() => { setLoadError(""); setRequest({ ...request }); }}>{t("Retry")}</button>
    </div> : request && <p role="status" className="report-field">
      <LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden="true" />{t("Loading report options…")}
    </p>}
    {roster && <>
      <fieldset disabled={sharing}>
        <legend><span className="report-field"><CalendarDays size={17} aria-hidden="true" />{t("Report period")}</span></legend>
        <div className="report-period">
          {[1, 3, 7, 30].map(period => <button key={period} type="button" aria-pressed={days === period}
            onClick={() => { setDays(period); setSendError(""); }}>{periodLabel(period)}</button>)}
        </div>
      </fieldset>
      <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">
        {t(selected?.scope === "team"
          ? "Everyone in this chat will see team members’ names and activity totals through send time in Tehran."
          : "Everyone in this chat will see activity counts up to the time you send, in Tehran time.")}
      </p>
      {sendError && <p role="alert">{t(sendError)}</p>}
      <button type="button" className="report-send" onClick={send} disabled={!selected || sharing}>
        {sharing ? <LoaderCircle className="motion-safe:animate-spin" size={18} aria-hidden="true" />
          : <Send className="rtl:-scale-x-100" size={18} aria-hidden="true" />}
        {t(sharing ? "Sending…" : value === "self" && days === 1 ? "Send my report for today" : "Send to this chat")}
      </button>
    </>}
  </section>;
}
