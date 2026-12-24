import { t, tError } from "../../i18n/locale.js";
import { Check, ChevronLeft } from "../../icons/lucide.js";
import { getAvatarInitials } from "../../utils/avatarInitials.js";
import Avatar from "../common/Avatar.jsx";
import VerifiedBadge from "../common/VerifiedBadge.jsx";
import UserRoleBadge from "../common/UserRoleBadge.jsx";

const labels = {
  admin: "Site admin", superadmin: "General manager", supervisor: "Office supervisor",
  marketing_manager: "Range manager", consultant: "Property consultant",
};

export default function StaffList({ directory, selected, onPick, disabled, className = "" }) {
  const { users = [], loading, more, error } = directory;
  return <div className={"app-scroll ouj-people overflow-y-auto overscroll-contain " + className}
    aria-label={t("Ouj colleagues")} role="group" aria-busy={loading}>
    {users.map(person => {
      const label = person.nickname || person.username;
      const checked = selected?.has(person.username);
      return <button type="button" className="ouj-person" key={person.username} disabled={disabled}
        aria-pressed={checked} onClick={() => onPick(person)}>
        <Avatar src={person.avatar_url} alt="" name={label} color={person.color || "#66308d"}
          initials={getAvatarInitials(label)} showOnlineBadge={person.status === "online"} className="h-11 w-11 shrink-0" />
        <span className="grid min-w-0 flex-1 gap-1 text-start">
          <span className="flex items-center gap-1 font-semibold">
            <bdi className="truncate">{label}</bdi>
            {!!person.verified && <VerifiedBadge size={14} />}
            <UserRoleBadge role={person.role} size={14} />
          </span>
          <span className="truncate text-xs text-slate-500 dark:text-slate-400">
            {labels[person.staffRole] ? t(labels[person.staffRole]) : <bdi dir="ltr">@{person.username}</bdi>}
          </span>
        </span>
        {selected ? <span className="ouj-person-mark">{checked && <Check size={15} />}</span>
          : <ChevronLeft size={17} className="text-slate-400 ltr:rotate-180" />}
      </button>;
    })}
    {loading && <p role="status" className="p-3 text-center text-sm">{t("Searching...")}</p>}
    {error && <p role="alert" className="p-2 text-sm text-rose-600 dark:text-rose-300">{tError(error)}</p>}
    {!error && !users.length && !loading && !more && <p className="py-5 text-center text-sm">{t("No users found.")}</p>}
    {more && !loading && <button type="button" onClick={more} className="min-h-11 w-full text-sm font-semibold text-brand-700 dark:text-brand-200">{t(error ? "Retry" : "Load more")}</button>}
  </div>;
}
