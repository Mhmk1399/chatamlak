import { useId } from "react";
import DynamicSelect from "../../common/DynamicSelect.jsx";
import { t } from "../../../i18n/locale.js";
import { toolButton, toolInput } from "../tools/toolStyles.js";
import { supervisorAnswer } from "./supervisorReport.js";

const countDigits = raw => raw.replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))
  .replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c));

function Count({ label, value, onChange, disabled }) {
  const id = useId();
  return <div className="ouj-report-field"><label htmlFor={id}>{label}</label>
    <div className="ouj-supervisor-count">
    <button type="button" className={toolButton} aria-label={t("Increase {field}", { field: label })}
      disabled={disabled || value >= 9999} onClick={() => onChange((value ?? 0) + 1)}>+</button>
    <input id={id} className={toolInput} type="text" inputMode="numeric" maxLength={4} value={value ?? ""} disabled={disabled}
      placeholder={t("Unspecified")} onChange={event => {
        const digits = countDigits(event.target.value);
        if (/^\d{0,4}$/.test(digits)) onChange(digits === "" ? null : Number(digits));
      }} />
    <button type="button" className={toolButton} aria-label={t("Decrease {field}", { field: label })}
      disabled={disabled || value == null || value === 0} onClick={() => onChange(value - 1)}>−</button>
    </div>
  </div>;
}

function Pick({ label, options, value = "", onChange, disabled, placeholder, searchable }) {
  const id = useId();
  return <div className="ouj-report-field"><label htmlFor={id}>{label}</label>
    <DynamicSelect id={id} label={label} options={options} value={value} onChange={onChange}
      disabled={disabled || !options.length} searchable={searchable} placeholder={placeholder} />
  </div>;
}

export default function SupervisorDailyField({ label, value: raw, metadata, onChange, disabled, invalid }) {
  const value = supervisorAnswer(raw);
  const { activities, performance } = value;
  const { kinds = [], advisors = [], periods = [] } = metadata || {};
  const choices = advisors.map(({ id, label: name }) => ({ value: id, label: name }));
  const change = (key, index, patch) => onChange({ ...value, [key]: value[key].map((row, i) => i === index ? { ...row, ...patch } : row) });
  const remove = (key, index) => onChange({ ...value, [key]: value[key].filter((_, i) => i !== index) });
  const append = (key, row) => onChange({ ...value, [key]: [...value[key], row] });
  return <fieldset className="ouj-supervisor-field" disabled={disabled} aria-invalid={invalid || undefined}>
    <legend>{label}</legend>
    <section aria-label={t("Activities and follow-ups")}>
      <h4>{t("Activities and follow-ups")}</h4>
      <div className="ouj-supervisor-chips">{kinds.map(kind => <button type="button" className={toolButton} key={kind.value}
        disabled={disabled || activities.length >= 40} onClick={() => append("activities", { kind: kind.value, actions: [], advisorIds: [] })}>
        + {kind.label}</button>)}</div>
      {activities.map((row, index) => {
        const group = kinds.find(k => k.value === row.kind);
        const set = patch => change("activities", index, patch);
        return <div className="ouj-supervisor-row" key={index} role="group" aria-label={group?.label || row.kind}>
          <header><strong>{group?.label || row.kind}</strong><button type="button" className={toolButton}
            aria-label={t("Remove activity {number}", { number: index + 1 })} onClick={() => remove("activities", index)}>{t("Remove")}</button></header>
          {!!group?.actions.length && <div className="ouj-supervisor-chips">{group.actions.map(action =>
            <button type="button" key={action.value} aria-pressed={row.actions.includes(action.value)} className={toolButton}
              onClick={() => set({ actions: row.actions.includes(action.value) ? row.actions.filter(a => a !== action.value) : [...row.actions, action.value] })}>
              {action.label}</button>)}</div>}
          <div className="ouj-supervisor-grid">
            {!!advisors.length && <Pick label={t("Add an advisor to this activity")} disabled={disabled || row.advisorIds.length >= 20}
              searchable options={choices.filter(a => !row.advisorIds.includes(a.value))}
              onChange={id => set({ advisorIds: [...row.advisorIds, id] })} />}
            <Pick label={t("Related period")} disabled={disabled} options={[{ value: "", label: t("Unspecified") }, ...periods]}
              value={row.period || ""} onChange={period => set({ period })} />
          </div>
          {!!row.advisorIds.length && <div className="ouj-supervisor-chips">{row.advisorIds.map(id => {
            const name = advisors.find(a => a.id === id)?.label || t("Former team member");
            return <button type="button" className={toolButton} key={id} aria-label={t("Remove {advisor}", { advisor: name })}
              onClick={() => set({ advisorIds: row.advisorIds.filter(a => a !== id) })}>{name} ×</button>;
          })}</div>}
          <details open={!group?.actions.length || undefined}><summary>{t("People and short note")}</summary>
            <label className="ouj-report-field">{t("Other parties")}<input className={toolInput} dir="auto"
              maxLength={180} value={row.party || ""} onChange={event => set({ party: event.target.value })} /></label>
            <label className="ouj-report-field">{t("Short note")}<textarea className={toolInput} dir="auto"
              maxLength={500} rows={2} value={row.note || ""} onChange={event => set({ note: event.target.value })} /></label>
          </details>
        </div>;
      })}
    </section>
    <section aria-label={t("Advisor performance")}><h4>{t("Advisor performance")}</h4>
      {advisors.length ? <Pick label={t("Add an advisor's results")} searchable disabled={disabled || performance.length >= 100}
        options={choices.filter(a => !performance.some(row => row.advisorId === a.value))}
        onChange={advisorId => append("performance", { advisorId, listings: null, promotions: null })} />
        : <p>{t("No team members are available.")}</p>}
      {performance.map((row, index) => {
        const name = advisors.find(a => a.id === row.advisorId)?.label || t("Former team member");
        const set = patch => change("performance", index, patch);
        return <div className="ouj-supervisor-row" key={row.advisorId} role="group" aria-label={name}>
          <header><strong>{name}</strong><button type="button" className={toolButton} aria-label={t("Remove {advisor}", { advisor: name })}
            onClick={() => remove("performance", index)}>{t("Remove")}</button></header>
          <div className="ouj-supervisor-grid">
            <Count label={t("Listing count")} value={row.listings} disabled={disabled} onChange={listings => set({ listings })} />
            <Count label={t("Promotion count")} value={row.promotions} disabled={disabled || row.promoted} onChange={promotions => set({ promotions })} />
          </div>
          <label className="ouj-report-check"><input type="checkbox" checked={!!row.promoted} onChange={event =>
            set({ promoted: event.target.checked, promotions: null })} />{t("Promoted, count unknown")}</label>
        </div>;
      })}
    </section>
  </fieldset>;
}

export function SupervisorSummary({ value, metadata, locale }) {
  if (!value || (!value.activities?.length && !value.performance?.length)) return t("No answer");
  return <div className="ouj-supervisor-summary">
    {!!value.activities?.length && <ul>{value.activities.map((row, i) => {
      const kind = metadata?.kinds?.find(k => k.value === row.kind);
      const period = metadata?.periods?.find(p => p.value === row.period)?.label;
      const details = [...(row.actions || []).map(id => kind?.actions?.find(a => a.value === id)?.label || id),
        ...(row.advisorNames || []), row.party, period, row.note].filter(Boolean);
      return <li key={i}><strong>{kind?.label || row.kind}</strong>{details.length ? " · " + details.join("، ") : ""}</li>;
    })}</ul>}
    {!!value.performance?.length && <ul>{value.performance.map(row => <li key={row.advisorId}>
      <strong>{row.advisorName || t("Former team member")}</strong>{" · "}
      {[row.listings != null && t("{count} listings", { count: row.listings.toLocaleString(locale) }),
        row.promotions != null ? t("{count} promotions", { count: row.promotions.toLocaleString(locale) })
          : row.promoted && t("Promoted, count unknown")].filter(Boolean).join("، ")}
    </li>)}</ul>}
  </div>;
}
