import { tError as localizeError } from "../../../i18n/locale.js";
import { useId, useLayoutEffect, useRef } from "react";
import { useMessagingContext } from "../../../hooks/chat/useMessagingTools.js";
import { t, useLocale } from "../../../i18n/locale.js";
import { toolButton } from "./toolStyles.js";
import DynamicSelect from "../../common/DynamicSelect.jsx";

export default function MessagingToolbar() {
  useLocale();
  const context = useMessagingContext();
  const toolbarRef = useRef(null);
  const topicId = useId();
  useLayoutEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const panel = toolbar.parentElement;
    const update = () => panel.style.setProperty("--chat-tools-height", `${toolbar.getBoundingClientRect().height}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(toolbar);
    return () => { observer.disconnect(); panel.style.removeProperty("--chat-tools-height"); };
  }, []);
  if (!context) return null;
  const hasContent = context.extras.topics.length > 0 || context.extras.pinnedMessages?.length > 0 || context.error;
  return <div ref={toolbarRef} className={hasContent ? "ouj-thread-glass relative z-10 mx-2 flex shrink-0 flex-col gap-2 rounded-3xl p-1 sm:mx-3" : "shrink-0"}>
    {context.extras.topics.length > 0 && <div className="flex items-center gap-2 px-2 text-xs text-slate-500 dark:text-slate-300">
      <label htmlFor={topicId}>{t("Topics")}</label>
      <DynamicSelect id={topicId} label={t("Topics")} className="min-w-0 flex-1" value={context.topic} onChange={context.setTopic}
        options={[{ value: "", label: t("All topics") }, ...context.extras.topics.map(topic => ({ value: topic.id, label: t(topic.title) }))]} />
    </div>}
    {context.extras.pinnedMessages?.length > 0 && <div className="flex gap-2 overflow-x-auto" aria-label={t("Pinned messages")}>{context.extras.pinnedMessages.map((message) => <button key={message.id} type="button" className={`${toolButton} max-w-60 shrink-0`} onClick={() => { context.setTopic(""); context.openResult(message); }}><span className="truncate" dir="auto">📌 {message.body}</span></button>)}</div>}
    {context.error && <p role="alert" className="px-3 py-2 text-xs text-rose-600 dark:text-rose-300">{localizeError(context.error)}</p>}
  </div>;
}
