import { useCallback, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Dialog, I18nProvider, Modal, ModalOverlay, Popover } from "react-aria-components";
import { Check, ChevronDown, Close, Search } from "../../icons/lucide.js";
import { t, useLocale } from "../../i18n/locale.js";
import "./dynamic-select.css";

const mobileQuery = "(max-width: 767px)";
const isMobile = () => window.matchMedia(mobileQuery).matches;
function subscribeViewport(update) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
const normalize = (value) => String(value).trim().toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک")
  .replace(/[۰-۹]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit)).replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit));

function SelectPopup({ trigger, listId, label, value, options, searchable, onPick, onDismiss, initialEdge, locale }) {
  const mobile = useSyncExternalStore(subscribeViewport, isMobile, () => false);
  const list = useRef(null), search = useRef(null);
  const [query, setQuery] = useState("");
  const [width, setWidth] = useState(null);
  const term = normalize(query);
  const matches = term ? options.filter(option => normalize(option.label).includes(term)) : options;
  const enabled = matches.filter((option) => !option.disabled);
  const [cursor, setCursor] = useState(() => {
    if (initialEdge === "first") return enabled[0]?.value;
    if (initialEdge === "last") return enabled.at(-1)?.value;
    return value;
  });
  const active = enabled.find((option) => option.value === cursor) ?? enabled[0];
  const activeId = active && `${listId}-${matches.indexOf(active)}`;
  const typeAhead = useRef({ prefix: "", time: 0 });

  useLayoutEffect(() => {
    if (mobile || !trigger.current) return;
    const anchor = trigger.current;
    const measure = () => setWidth(anchor.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [mobile, trigger]);

  // These elements mount inside the overlay portal, sometimes after its owner.
  const attachList = useCallback(element => {
    list.current = element;
    if (mobile || !searchable) element?.focus({ preventScroll: true });
  }, [mobile, searchable]);
  const attachSearch = useCallback(element => {
    search.current = element;
    if (!mobile) element?.focus({ preventScroll: true });
  }, [mobile]);
  useLayoutEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId, cursor, query]);

  function navigate(event) {
    const key = event.key;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (key === "Escape") {
      event.preventDefault(); event.stopPropagation(); onDismiss(); return;
    }
    if (key === "Tab") {
      if (!mobile) {
        // Resume native tab order at the trigger, outside the portaled popup.
        event.stopPropagation(); flushSync(onDismiss); trigger.current?.focus({ preventScroll: true });
      }
      return;
    }
    if (event.target === search.current && !["ArrowDown", "ArrowUp", "Enter"].includes(key)) return;
    if (event.target !== list.current && event.target !== search.current) return;
    const index = enabled.indexOf(active);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
      event.preventDefault(); event.stopPropagation();
      if (!enabled.length) return;
      const next = key === "Home" ? 0 : key === "End" ? enabled.length - 1 :
        Math.max(0, Math.min(enabled.length - 1, index + (key === "ArrowDown" ? 1 : -1)));
      list.current?.focus({ preventScroll: true }); setCursor(enabled[next].value);
    } else if (key === "Enter" || key === " ") {
      event.preventDefault(); event.stopPropagation(); if (active) onPick(active);
    } else if (key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.stopPropagation();
      const now = performance.now(), prior = typeAhead.current;
      const prefix = normalize((now - prior.time < 600 ? prior.prefix : "") + key);
      typeAhead.current = { prefix, time: now };
      const found = enabled.find((option) => normalize(option.label).startsWith(prefix));
      if (found) setCursor(found.value);
    }
  }

  const content = <>
    {mobile && <header className="ouj-select-heading"><span>{label}</span>
      <button type="button" aria-label={t("Close")} onClick={onDismiss}><Close size={20} aria-hidden="true" /></button>
    </header>}
    {searchable && <div className="ouj-select-search"><Search size={18} aria-hidden="true" />
      <input aria-label={t("Search")} ref={attachSearch} type="search" placeholder={t("Search")} autoComplete="off" value={query}
        aria-controls={listId} onChange={(event) => { setQuery(event.target.value); setCursor(undefined); }} />
      {query && <button type="button" aria-label={t("Clear search")} onClick={() => {
        setQuery(""); setCursor(undefined); search.current?.focus();
      }}><Close size={17} aria-hidden="true" /></button>}
    </div>}
    <div ref={attachList} id={listId} role="listbox" aria-label={label} aria-activedescendant={activeId} tabIndex={0} className="ouj-select-list">
      {matches.map((option, index) => <div role="option" id={`${listId}-${index}`} key={option.value}
        aria-selected={option.value === value} aria-disabled={option.disabled || undefined} data-active={option === active || undefined}
        className="ouj-select-option" onClick={() => { if (!option.disabled) onPick(option); }}>
        <span dir="auto">{option.label}</span>{option.value === value && <Check size={18} aria-hidden="true" />}
      </div>)}
    </div>
    {!matches.length && <p className="ouj-select-empty" role="status">{t("No results.")}</p>}
  </>;
  const direction = locale === "fa" ? "rtl" : "ltr";
  if (mobile) return <ModalOverlay isOpen isDismissable onOpenChange={(next) => { if (!next) onDismiss(); }} className="ouj-select-overlay">
    <Modal className="ouj-select-modal">
      <Dialog aria-label={label} dir={direction} className="ouj-select-mobile-dialog">
        <div className="ouj-select-sheet" onKeyDown={navigate}>{content}</div>
      </Dialog>
    </Modal>
  </ModalOverlay>;
  return <Popover isOpen triggerRef={trigger} placement="bottom start" offset={5} containerPadding={8}
    style={width ? { "--ouj-select-width": width + "px" } : undefined}
    onOpenChange={(next) => { if (!next) onDismiss(); }} aria-label={label} className="ouj-select-popover">
    <div dir={direction} className="ouj-select-body" onKeyDown={navigate}>{content}</div>
  </Popover>;
}

export default function DynamicSelect({ options, value, onChange, label, placeholder, id, name, required = false,
  invalid = false, disabled = false, searchable = options.length >= 8, className = "" }) {
  const locale = useLocale(), unique = useId();
  const listId = unique + "-options";
  const valueId = unique + "-value";
  const trigger = useRef(null);
  const [openFrom, setOpenFrom] = useState(null);
  const [touched, setTouched] = useState(false);
  const open = openFrom !== null && !disabled;
  const selected = options.find((option) => option.value === value);
  const noValue = value == null || value === "";
  const dismiss = () => { setOpenFrom(null); trigger.current?.focus({ preventScroll: true }); };
  if (disabled && openFrom !== null) setOpenFrom(null);

  return <div className={`ouj-select-field ${className}`}>
    <button id={id} ref={trigger} role="combobox" type="button" disabled={disabled} aria-label={label} aria-describedby={valueId}
      aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? listId : undefined}
      aria-invalid={invalid || (touched && required && noValue) || undefined} aria-required={required || undefined}
      className="ouj-select-trigger" onClick={() => setOpenFrom(open ? null : "current")}
      onKeyDown={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.stopPropagation(); event.preventDefault();
          setOpenFrom(event.key === "Home" ? "first" : event.key === "End" ? "last" : "current");
        }
      }}>
      <span id={valueId} dir="auto">{selected?.label ?? placeholder ?? t("Choose an option")}</span><ChevronDown size={17} aria-hidden="true" />
    </button>
    {(name || required) && <input type={required ? "text" : "hidden"} className="sr-only" aria-hidden="true" tabIndex={-1}
      name={name} disabled={disabled} required={required} value={value ?? ""} onChange={() => {}}
      onInvalid={(event) => {
        event.preventDefault(); setTouched(true);
        if (event.target.form?.querySelector(":invalid") === event.target) trigger.current?.focus();
      }} />}
    {open && <I18nProvider locale={locale === "fa" ? "fa-IR" : "en-US"}>
      <SelectPopup trigger={trigger} listId={listId} label={label} value={value} options={options} searchable={searchable}
        initialEdge={openFrom} locale={locale} onDismiss={dismiss} onPick={(option) => {
          dismiss(); if (option.value !== value) onChange(option.value);
        }} />
    </I18nProvider>}
  </div>;
}
