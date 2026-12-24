import { useCallback, useId, useRef, useState } from "react";
import { t, useLocale } from "../../i18n/locale.js";
import { Ban, CirclePlus, EllipsisVertical, Pencil, ShieldCheck, ShieldOff, Trash } from "../../icons/lucide.js";
import AnchoredMenu from "../common/AnchoredMenu.jsx";
import Tooltip from "../common/Tooltip.jsx";
import { iconBtn } from "./adminShared.js";

export default function UserActions({ user, currentUser, onEdit, onAction }) {
  useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const menuId = useId();
  const close = useCallback((restore = true) => {
    setOpen(false);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }, []);
  const self = user.id === currentUser.id;
  const admin = user.role === "admin";
  const owner = user.role === "owner";
  if (!self && currentUser.role !== "owner" && (owner || admin)) {
    return <span className="text-xs text-slate-500 dark:text-slate-400">{t("Read only")}</span>;
  }
  const label = t("More actions for @{username}", { username: user.username });
  const select = type => {
    close();
    onAction({ type, user });
  };
  const item = "flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-start text-sm transition hover:bg-slate-100 dark:hover:bg-white/5";
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Tooltip label={t("Edit")}>
        <button type="button" aria-label={t("Edit")} onClick={() => onEdit(user)} className={iconBtn("slate")}><Pencil size={16} /></button>
      </Tooltip>
      {!self && (
        <button type="button" ref={trigger} aria-haspopup="menu" aria-label={label} aria-expanded={open}
          aria-controls={open ? menuId : undefined} onClick={() => setOpen(v => !v)} className={iconBtn("slate")}>
          <EllipsisVertical size={17} />
        </button>
      )}
      {!self && open && (
        <AnchoredMenu id={menuId} anchorRef={trigger} label={label} onClose={close}>
          {!user.banned && !owner && (
            <button type="button" role="menuitem" className={item} onClick={() => select("role")}>
              {admin ? <ShieldOff size={16} /> : <ShieldCheck size={16} />}
              {admin ? t("Demote from admin") : t("Promote to admin")}
            </button>
          )}
          <button type="button" role="menuitem" className={item} onClick={() => select("ban")}>
            {user.banned ? <CirclePlus size={16} /> : <Ban size={16} />}
            {user.banned ? t("Unban") : t("Ban")}
          </button>
          <button type="button" role="menuitem" className={item + " text-rose-600 dark:text-rose-300"} onClick={() => select("delete")}>
            <Trash size={16} />{t("Delete")}
          </button>
        </AnchoredMenu>
      )}
    </div>
  );
}
