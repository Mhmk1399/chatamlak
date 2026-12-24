import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, File, ImageIcon, Mic, Play, Video } from "../../../icons/lucide.js";
import { useToolData } from "../../../hooks/chat/useToolData.js";
import { formatLocalDate, t, tError, useLocale } from "../../../i18n/locale.js";
import { mediaTime } from "../../../utils/videoNote.js";

const kinds = [
  ["all", "All"], ["image", "Images"], ["video", "Videos"],
  ["video_note", "Video notes"], ["audio", "Voice and audio"], ["document", "Documents"],
];
const visual = file => /^(image|video)\//.test(file.mime_type);
const isVideo = file => file.mime_type?.startsWith("video/");
const size = (n, locale) => {
  const mb = n >= 1048576;
  return (n / (mb ? 1048576 : 1024)).toLocaleString(locale, { maximumFractionDigits: 1 }) + (mb ? " MB" : " KB");
};

function Tile({ file, onOpen }) {
  const [failed, setFailed] = useState(false);
  const video = isVideo(file);
  const thumbnail = file.thumbUrl || (!video && file.size_bytes <= 2 * 1024 * 1024 ? file.url : null);
  const note = file.kind === "video_note";
  return <button type="button" className="ouj-gallery-tile" onClick={onOpen} aria-label={file.original_name || t("View file")}>
    {thumbnail && !failed
      ? <img loading="lazy" decoding="async" alt="" className={note ? "rounded-full" : ""} src={thumbnail} onError={() => setFailed(true)} />
      : video ? <Video size={28} /> : <ImageIcon size={28} />}
    {video && <span className="ouj-gallery-duration" dir="ltr"><Play size={11} fill="currentColor" />
      {file.duration_seconds > 0 ? mediaTime(file.duration_seconds) : t(note ? "Video notes" : "Videos")}</span>}
  </button>;
}

function Viewer({ files, index, select, onClose }) {
  const file = files[index];
  const [failed, setFailed] = useState(false);
  const start = useRef(null);
  const back = useRef(null);
  const locale = useLocale();
  useEffect(() => { back.current?.focus({ preventScroll: true }); }, []);
  const move = delta => {
    if (files[index + delta]) select(index + delta);
  };
  return <section className="ouj-gallery-viewer" aria-label={t("View file")}
    onKeyDown={event => {
      if (event.target.tagName === "VIDEO") return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        move((event.key === "ArrowRight") === (locale === "en") ? 1 : -1);
      }
    }}>
    <div className="flex items-center gap-2">
      <button ref={back} type="button" className="ouj-icon-button" aria-label={t("Back to media")} onClick={onClose}><ChevronRight className="ltr:rotate-180" /></button>
      <span className="min-w-0 flex-1 truncate text-sm font-medium" dir="auto">{file.original_name}</span>
      <a className="ouj-icon-button" href={file.url} download={file.original_name} aria-label={t("Open original file")}><Download size={20} /></a>
    </div>
    <div className="ouj-gallery-stage" onTouchStart={event => {
      start.current = event.touches.length === 1 ? event.touches[0] : null;
    }} onTouchEnd={event => {
      if (!start.current || event.touches.length) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.current.clientX;
      if (Math.abs(dx) > 55 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - start.current.clientY))
        move((dx < 0) === (locale === "en") ? 1 : -1);
      start.current = null;
    }}>
      {failed ? <p role="status">{t("Cannot preview this file.")}</p> : isVideo(file) ?
        <video playsInline controls preload="metadata" poster={file.thumbUrl} src={file.url} aria-label={file.original_name} onError={() => setFailed(true)} />
        : <img alt={file.original_name || t("View file")} src={file.url} onError={() => setFailed(true)} />}
    </div>
    <div className="flex items-center justify-between gap-2 text-sm">
      <button type="button" className="ouj-icon-button" aria-label={t("Previous file")} disabled={!index} onClick={() => move(-1)}><ChevronRight className="ltr:rotate-180" /></button>
      <span aria-live="polite">{formatLocalDate(file.created_at)} · <bdi dir="ltr">{size(file.size_bytes, locale)}</bdi></span>
      <button type="button" className="ouj-icon-button" aria-label={t("Next file")} disabled={index === files.length - 1} onClick={() => move(1)}><ChevronLeft className="ltr:rotate-180" /></button>
    </div>
  </section>;
}

function MediaPage({ chatId, kind, offset, changePage }) {
  const locale = useLocale();
  const remote = useToolData("/chats/" + chatId + "/media?kind=" + kind + "&offset=" + offset);
  const [index, select] = useState(null);
  const [audioId, setAudioId] = useState(null);
  const tile = useRef(null);
  const files = remote.data?.files || [];
  const gallery = files.filter(visual);
  if (remote.error) return <div className="p-4 text-center">
    <p role="alert">{tError(remote.error)}</p><button type="button" className="ouj-media-action" onClick={remote.reload}>{t("Retry")}</button>
  </div>;
  if (!remote.data) return <p role="status" className="py-12 text-center">{t("Loading media…")}</p>;
  return <>
    {index !== null && gallery[index] && <Viewer key={gallery[index].id} files={gallery} index={index} select={select}
      onClose={() => { select(null); requestAnimationFrame(() => tile.current?.focus()); }} />}
    <div hidden={index !== null}>
      {!!gallery.length && <div className="ouj-gallery-grid">
        {gallery.map((file, i) => <Tile key={file.id} file={file} onOpen={event => {
          tile.current = event.currentTarget;
          setAudioId(null);
          select(i);
        }} />)}
      </div>}
      {files.filter(file => !visual(file)).map(file => {
        const audio = file.mime_type?.startsWith("audio/");
        const label = file.original_name || t(audio ? "Voice and audio" : "Documents");
        return <div className="ouj-shared-file" key={file.id}>
          <div className="flex min-w-0 items-center gap-3">
            {audio ? <button className="ouj-media-type" type="button" aria-expanded={audioId === file.id}
              onClick={() => setAudioId(audioId === file.id ? null : file.id)} aria-label={label}>
              {audioId === file.id ? <Mic size={18} /> : <Play fill="currentColor" size={18} />}
            </button> : <span className="ouj-media-type"><File size={20} /></span>}
            <div className="min-w-0 flex-1">
              <a className="block truncate text-sm font-semibold" dir="auto" href={file.url} target="_blank" rel="noreferrer">{label}</a>
              <p className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                <time>{formatLocalDate(file.created_at)}</time><bdi dir="ltr">{size(file.size_bytes, locale)}</bdi>
                {audio && file.duration_seconds > 0 && <bdi dir="ltr">{mediaTime(file.duration_seconds)}</bdi>}
              </p>
            </div>
            <a className="ouj-icon-button" download={label} href={file.url} aria-label={t("Open original file") + " " + label}><Download size={19} /></a>
          </div>
          {audioId === file.id && <audio src={file.url} controls autoPlay aria-label={label} className="mt-2 h-11 w-full" />}
        </div>;
      })}
      {!files.length && <div className="flex flex-col items-center gap-3 py-12 text-sm text-slate-500 dark:text-slate-400">
        <ImageIcon size={32} />{t("No files in this section yet.")}
      </div>}
      <div className="flex justify-between gap-2">
        {offset > 0 && <button type="button" className="ouj-media-action" onClick={() => changePage(offset - 40)}>{t("Previous")}</button>}
        {remote.data.hasMore && <button type="button" className="ouj-media-action" onClick={() => changePage(offset + 40)}>{t("Load more")}</button>}
      </div>
    </div>
  </>;
}

export default function SharedMedia({ chatId }) {
  const [kind, setKind] = useState("all");
  const [offset, setOffset] = useState(0);
  const top = useRef(null);
  const changePage = page => {
    setOffset(page);
    top.current?.parentElement?.scrollTo({ top: 0 });
  };
  return <section ref={top}>
    <nav className="ouj-media-tabs" aria-label={t("Media")}>
      {kinds.map(([key, label]) => <button key={key} type="button" aria-pressed={kind === key}
        onClick={event => {
          setKind(key);
          changePage(0);
          event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}>{t(label)}</button>)}
    </nav>
    <MediaPage key={kind + ":" + offset} chatId={chatId} kind={kind} offset={offset} changePage={changePage} />
  </section>;
}
