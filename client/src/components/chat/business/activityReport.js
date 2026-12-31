import { t } from "../../../i18n/locale.js";
import { staffRoles } from "../../../utils/staffRoles.js";

const teams = {
  consultant: "All consultants",
  supervisor: "All supervisors",
  marketing_manager: "All range managers",
};

export const teamLabel = role => t(teams[role] || "Entire team");
export const periodLabel = days => days === 1 ? t("Today") : t("{days} days", { days });

export function reportOptions({ self, members, nextCursor, paged }) {
  const options = [{ value: "self", label: t("My report"), scope: "self" }];
  if (!members.length) return options;
  const roles = [...new Set(members.map(person => person.role))];
  if (roles.length > 1 || ((nextCursor || paged) && self.role !== "supervisor")) {
    options.push({ value: "team", label: teamLabel(), scope: "team" });
  }
  for (const role of roles) {
    options.push({ value: `team:${role}`, label: teamLabel(role), scope: "team", role });
  }
  for (const { id, name, role } of members) {
    if (id !== self.id) options.push({ value: id, label: `${name} · ${t(staffRoles[role])}`, scope: "member", memberId: id });
  }
  return options;
}
