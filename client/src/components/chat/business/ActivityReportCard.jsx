import { Activity, ChevronDown, Users } from "../../../icons/lucide.js";
import { formatNumber, t, useLocale } from "../../../i18n/locale.js";
import { hasPersian } from "../../../utils/fontUtils.js";
import { staffRoles } from "../../../utils/staffRoles.js";
import { teamLabel } from "./activityReport.js";
import "./activity-report-card.css";

const categories = {
  calls: "Calls and follow-ups", visits: "Visits and inspections", tasks: "Tasks",
  listings: "Property listings", customers: "Customers and requests", deals: "Meetings and contracts",
  promotions: "Listing promotions", supplemental_reports: "Supplemental reports", other: "Other activities",
};
const outcomes = {
  connectedCalls: "Connected calls", unansweredCalls: "Unanswered calls",
  plannedVisits: "Visits scheduled", recordedVisits: "Visit results recorded",
  plannedInspections: "Inspections scheduled", completedInspections: "Inspections submitted",
  completedTasks: "Tasks completed", listingUpgrades: "Listing upgrades",
};

const formats = {};
function ReportDates({ from, to, days, locale }) {
  const language = locale === "fa" ? "fa-IR" : "en-US";
  const timeZone = "Asia/Tehran";
  const { date, time } = formats[language] ??= {
    date: new Intl.DateTimeFormat(language, { timeZone, day: "numeric", month: "short", year: "numeric" }),
    time: new Intl.DateTimeFormat(language, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  };
  return <div className="activity-card__dates">
    <p><time dateTime={from}>{days === 1 ? t("From the start of {day}", { day: date.format(new Date(from)) }) : date.format(new Date(from))}</time>
      {days > 1 && <> {t("to")} <time dateTime={to}>{date.format(new Date(to))}</time></>}</p>
    <p><time dateTime={to}>{t("Through {time} Tehran time", { time: time.format(new Date(to)) })}</time></p>
  </div>;
}

function Breakdown({ title, children }) {
  return <details className="activity-card__breakdown">
    <summary>{title}<ChevronDown size={16} aria-hidden="true" /></summary>
    {children}
  </details>;
}

export default function ActivityReportCard({ report }) {
  const locale = useLocale();
  const { name, role, scope, memberCount, members, total, counts } = report;
  const team = scope === "team";
  const Icon = team ? Users : Activity;
  const subject = team ? teamLabel(role) : name;
  const size = memberCount === 1 ? t("1 person") : t("{count} people", { count: memberCount });
  const results = Object.keys(outcomes).filter(key => report.outcomes[key] > 0);
  return <article className="activity-card" aria-label={t("Work report for {subject}", { subject })} dir={locale === "fa" ? "rtl" : "ltr"}>
    <header>
      <span className="activity-card__icon"><Icon size={20} aria-hidden="true" /></span>
      <div>
        <p>{t("Work report")} · {team ? size : t(staffRoles[role])}</p>
        <h3 className={hasPersian(subject) ? "font-fa" : undefined}><bdi>{subject}</bdi></h3>
      </div>
    </header>
    <ReportDates from={report.from} to={report.to} days={report.days} locale={locale} />
    <div className="activity-card__total">{t("Total activities")}<strong>{formatNumber(total)}</strong></div>
    {total ? <dl>
      {Object.keys(categories).filter(key => counts[key] > 0).sort((a, b) => counts[b] - counts[a]).map(key =>
        <div key={key}>
          <dt>{t(categories[key])}</dt>
          <dd><span className="activity-card__track" aria-hidden="true">
            <span style={{ inlineSize: `${100 * counts[key] / total}%` }} />
          </span>{formatNumber(counts[key])}</dd>
        </div>)}
    </dl> : <p className="py-2 text-center">{t("No activity recorded in this period.")}</p>}
    {results.length > 0 && <Breakdown title={t("Activity outcomes")}>
      <dl>{results.map(key => <div key={key}><dt>{t(outcomes[key])}</dt><dd>{formatNumber(report.outcomes[key])}</dd></div>)}</dl>
    </Breakdown>}
    {team && members.length > 0 && <Breakdown title={t("Activity by person")}>
      <dl>{members.map((person, index) => <div key={index}>
        <dt><bdi>{person.name}</bdi><small>{t(staffRoles[person.role])}</small></dt><dd>{formatNumber(person.total)}</dd>
      </div>)}</dl>
      {members.length < memberCount && <p>{t("Showing the top {count}. Totals include everyone.", { count: members.length })}</p>}
    </Breakdown>}
  </article>;
}
