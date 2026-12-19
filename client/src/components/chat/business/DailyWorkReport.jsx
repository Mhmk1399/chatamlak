import { useEffect, useId, useRef, useState } from "react";
import { apiFetch } from "../../../api/chatApi.js";
import { t, useLocale } from "../../../i18n/locale.js";
import { CalendarDays } from "../../../icons/lucide.js";
import { clearCrmTaskIntent, getCrmTaskIntent } from "../../../utils/crmTaskIdempotency.js";
import DynamicSelect from "../../common/DynamicSelect.jsx";
import { PersianDateField } from "../../common/PersianDateTimeField.jsx";
import SupervisorDailyField, { SupervisorSummary } from "./SupervisorDailyField.jsx";
import { supervisorAnswer, supervisorIssue } from "./supervisorReport.js";
import { toolButton, toolInput } from "../tools/toolStyles.js";
import "./daily-work-report.css";

const endpoint = "/api/integrations/crm/work-report";
const dayFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", year: "numeric", month: "long", day: "numeric" });
const displayDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dayFormat.format(date);
};

async function requestReport(url, options) {
  const response = await apiFetch(url, { cache: "no-store", ...options });
  if (!response.ok) {
    const error = new Error();
    error.status = response.status;
    const result = await response.json().catch(() => ({}));
    error.code = result.code || result.error?.code;
    const candidate = result.error?.requestId || response.headers.get("X-Correlation-Id") || "";
    if (/^[A-Za-z0-9._:-]{1,128}$/.test(candidate)) error.requestId = candidate;
    throw error;
  }
  return response.json();
}

function accessMessage(status) {
  if (status === 403) return "You do not have access to work reports.";
  if (status === 401) return "Sign in with your Ouj Melk account to open work reports.";
  return null;
}

function numericAnswer(value) {
  const normalized = String(value).trim().replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))
    .replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace("٫", ".");
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
}

function ReportField({ field, value, onChange, invalid, disabled, metadata }) {
  const id = useId();
  const label = field.label + (field.required ? " *" : "");
  const props = { value: value ?? "", required: field.required, placeholder: field.placeholder,
    "aria-invalid": invalid || undefined, className: toolInput, onChange: event => onChange(event.target.value) };
  if (field.type === "supervisor_daily") return <SupervisorDailyField label={label} value={value} onChange={onChange}
    metadata={metadata} disabled={disabled} invalid={invalid} />;
  if (field.type === "date") return <PersianDateField label={label} value={value} onChange={onChange} isRequired={field.required} isInvalid={invalid} />;
  if (field.type === "checkbox") return <label className="ouj-report-check">
    <input type="checkbox" required={field.required} checked={value === true} onChange={event => onChange(event.target.checked)} aria-invalid={invalid || undefined} />
    {label}
  </label>;
  if (field.type === "select") return <div className="ouj-report-field">
    <label htmlFor={id}>{label}</label>
    <DynamicSelect id={id} label={label} value={value ?? ""} onChange={onChange}
      required={field.required} invalid={invalid} disabled={disabled}
      options={[{ value: "", label: t("Choose an option") }, ...field.options.map(option => ({ value: option, label: option }))]} />
  </div>;
  return <label className="ouj-report-field"><span>{label}</span>
    {field.type === "textarea" ? <textarea {...props} dir="auto" rows={3} maxLength={5000} />
      : <input {...props} dir="auto" type="text" inputMode={field.type === "number" ? "decimal" : "text"} maxLength={field.type === "number" ? 40 : 5000} />}
  </label>;
}

function SubmittedReports({ reports, locale, metadata }) {
  if (!reports.length) return null;
  function displayAnswer({ type, value }) {
    if (type === "supervisor_daily") return <SupervisorSummary value={value} metadata={metadata} locale={locale} />;
    if (value == null || value === "") return t("No answer");
    if (type === "checkbox") return t(value === true ? "Yes" : "No");
    if (type === "date") return displayDate(String(value));
    if (typeof value === "number") return value.toLocaleString(locale);
    return String(value);
  }
  return <section className="ouj-report-history">
    <h3>{t("Submitted today ({count})", { count: reports.length })}</h3>
    {reports.map(report => <details key={report.id}>
      <summary>{report.templateTitle}
        {report.createdAt && <time dateTime={report.createdAt}>{new Date(report.createdAt).toLocaleTimeString(locale, { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hour12: false })}</time>}
      </summary>
      <dl>{report.answers.map(answer => <div key={answer.key}><dt>{answer.label}</dt><dd>{displayAnswer(answer)}</dd></div>)}</dl>
    </details>)}
  </section>;
}

function mergeById(previous, page) {
  return [...new Map([...previous, ...page].map(row => [row.id, row])).values()];
}

export default function DailyWorkReport({ accountKey, draftRef }) {
  const locale = useLocale();
  const templateSelectId = useId();
  const [data, setData] = useState(null);
  const [load, setLoad] = useState({ query: "" });
  const [loadError, setLoadError] = useState("");
  const [trackingId, setTrackingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [drafts, setDrafts] = useState({});
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [badField, setBadField] = useState(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    requestReport(endpoint + load.query, { signal: controller.signal }).then(page => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(page.templates) || !Array.isArray(page.reports) || !page.today) throw new Error();
      if (load.day && page.today !== load.day) {
        setData(null); setDrafts({}); setCompleted(false); setSelectedId(""); setError(""); setLoad({ query: "" });
        return;
      }
      if (!load.query) {
        const cached = draftRef?.current;
        if (cached && cached.accountKey === accountKey && cached.day === page.today) {
          setDrafts(cached.drafts); setSelectedId(cached.selectedId);
        } else if (!load.keepAnswers) {
          const weekday = (new Date(page.today).getUTCDay() + 1) % 7;
          const submitted = new Set(page.reports.map(report => report.templateId));
          const due = page.templates.find(item => !submitted.has(item.id) && (!item.requiredWeekdays?.length || item.requiredWeekdays.includes(weekday)));
          setDrafts({}); setSelectedId(due?.id || "");
        }
      }
      const hasSupervisorForm = page.templates.some(item => item.fields?.some(field => field.type === "supervisor_daily"));
      setData(previous => !load.query || !previous ? page : { ...page,
        supervisorReport: hasSupervisorForm ? page.supervisorReport : previous.supervisorReport || page.supervisorReport,
        templates: mergeById(previous.templates, page.templates), reports: mergeById(previous.reports, page.reports) });
      setLoading(false);
    }).catch(cause => {
      if (controller.signal.aborted) return;
      setTrackingId(cause.requestId || "");
      setLoadError(accessMessage(cause.status) || "Could not load your work reports."); setLoading(false);
    });
    return () => controller.abort();
  }, [load, accountKey, draftRef]);

  const template = data?.templates.find(item => item.id === selectedId) || data?.templates[0];
  const answers = drafts[template?.id] || {};
  function startLoad(next) {
    setLoadError(""); setTrackingId(""); setLoading(true); setLoad(next);
  }
  function changeTemplate(id) {
    if (draftRef && accountKey) draftRef.current = { accountKey, day: data.today, selectedId: id, drafts };
    setSelectedId(id); setCompleted(false); setBadField(null); setError("");
  }
  function updateAnswer(key, value) {
    const next = { ...drafts, [template.id]: { ...answers, [key]: value } };
    if (draftRef && accountKey) draftRef.current = { accountKey, day: data.today, selectedId: template.id, drafts: next };
    setDrafts(next); setBadField(null); setError("");
  }
  async function submit(event) {
    event.preventDefault(); event.stopPropagation();
    if (inFlight.current || !template) return;
    const normalized = Object.create(null);
    for (const [index, field] of template.fields.entries()) {
      const raw = Object.hasOwn(answers, field.key) ? answers[field.key] : undefined;
      if (field.type === "supervisor_daily") {
        const daily = supervisorAnswer(raw);
        const issue = supervisorIssue(daily, data.supervisorReport, field.required);
        if (issue) {
          setBadField(field.key); setError(t(issue));
          event.currentTarget.querySelectorAll("[data-report-field]")[index]?.querySelector("button:not(:disabled)")?.focus();
          return;
        }
        normalized[field.key] = daily;
        continue;
      }
      const value = field.type === "checkbox" ? raw === true : String(raw ?? "").trim();
      const missing = field.required && (value === false || value === "");
      const number = field.type === "number" && value !== "" ? numericAnswer(value) : null;
      if (missing || (number !== null && !Number.isFinite(number))) {
        setBadField(field.key);
        setError(t(missing ? "Complete “{field}”." : "Enter a valid number for “{field}”.", { field: field.label }));
        event.currentTarget.querySelectorAll("[data-report-field]")[index]?.querySelector('input:not([type="hidden"]),textarea,[role=combobox],[role=spinbutton]')?.focus();
        return;
      }
      normalized[field.key] = number ?? value;
    }
    inFlight.current = true; setSaving(true); setError(""); setTrackingId(""); setBadField(null);
    const body = { templateId: template.id, reportDay: data.today, answers: normalized };
    try {
      const intent = await getCrmTaskIntent({ conversationId: "work-report", task: { accountKey, day: data.today, ...body } });
      const { report } = await requestReport(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": intent.key }, body: JSON.stringify(body),
      });
      if (!report?.id || !Array.isArray(report.answers)) throw new Error();
      clearCrmTaskIntent(intent);
      const cached = draftRef?.current;
      if (cached && cached.accountKey === accountKey && cached.day === data.today && cached.drafts[template.id] === drafts[template.id]) {
        draftRef.current = { ...cached, drafts: { ...cached.drafts, [template.id]: {} } };
      }
      setDrafts(previous => ({ ...previous, [template.id]: {} }));
      setCompleted(true);
      if (report.reportDay !== data.today) startLoad({ query: "" });
      else setData(previous => ({ ...previous, reports: [report, ...previous.reports.filter(item => item.id !== report.id)] }));
    } catch (cause) {
      setTrackingId(cause.requestId || "");
      if (cause.code === "REPORT_DAY_CHANGED") startLoad({ query: "", keepAnswers: true });
      const message = accessMessage(cause.status) || (cause.code === "REPORT_DAY_CHANGED" ? "The report date changed. Review your answers and submit for the new day."
        : cause.status === 404 ? "This report form is no longer available. Reopen reports to refresh."
        : cause.status === 400 ? "Review the answers and submit the report again." : "Could not confirm submission. Your answers are here. Try again.");
      setError(t(message));
    } finally { inFlight.current = false; setSaving(false); }
  }

  return <div className="ouj-daily-report">
    {data && <>
      <div className="ouj-business-report-date"><CalendarDays size={19} aria-hidden="true" /><span>{t("Today")}</span>
        <time dateTime={data.today} lang="fa">{displayDate(data.today)}</time></div>
      {template ? <>
        {data.templates.length > 1 ? <div className="ouj-report-field">
          <label htmlFor={templateSelectId}>{t("Report form")}</label>
          <DynamicSelect id={templateSelectId} label={t("Report form")} value={template.id}
            onChange={changeTemplate} disabled={saving}
            options={data.templates.map(item => ({ value: item.id, label: item.title }))} />
        </div> : <h3>{template.title}</h3>}
        {completed ? <div className="ouj-report-saved"><p role="status">{t("Your report was submitted.")}</p>
          <button type="button" className={toolButton} onClick={() => setCompleted(false)}>{t("Fill another report")}</button></div>
          : <form onSubmit={submit} noValidate>
            {template.description && <p>{template.description}</p>}
            <fieldset disabled={saving}>
              {template.fields.map(field => <div key={field.key} data-report-field>
                <ReportField field={field} value={Object.hasOwn(answers, field.key) ? answers[field.key] : undefined}
                  invalid={badField === field.key} disabled={saving} metadata={data.supervisorReport} onChange={value => updateAnswer(field.key, value)} />
              </div>)}
            </fieldset>
            {error && <div className="ouj-report-error" role="alert"><p>{error}</p>{trackingId && <p>{t("Tracking ID")}: <code dir="ltr">{trackingId}</code></p>}</div>}
            <button className="ouj-report-submit" type="submit" disabled={saving || (loading && !load.query)}>{t(saving ? "Submitting report…" : "Submit report")}</button>
          </form>}
      </> : <p>{t("No report form is assigned to you.")}</p>}
      <SubmittedReports reports={data.reports} locale={locale} metadata={data.supervisorReport} />
    </>}
    {loading && <p role="status">{t("Loading work reports…")}</p>}
    {loadError && <div><p role="alert" className="ouj-report-error">{t(loadError)}</p>
      {trackingId && <p>{t("Tracking ID")}: <code dir="ltr">{trackingId}</code></p>}
      <button type="button" className={toolButton} onClick={() => startLoad({ ...load })}>{t("Retry")}</button></div>}
    {!loading && !loadError && (data?.nextTemplateCursor || data?.nextReportCursor) && <button type="button" className={toolButton}
      onClick={() => startLoad({ query: "?" + new URLSearchParams({ templateCursor: data.nextTemplateCursor || "end", reportCursor: data.nextReportCursor || "end" }), day: data.today })}>
      {t("Load more forms and reports")}
    </button>}
  </div>;
}
