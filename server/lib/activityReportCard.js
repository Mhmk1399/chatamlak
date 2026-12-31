import { createHash } from "node:crypto";
import { PlatformContractError } from "./crmTaskCommand.js";

const teamRoles = ["consultant", "supervisor", "marketing_manager"];
const staffRoles = [...teamRoles, "admin", "superadmin"];
const categories = ["calls", "visits", "promotions", "tasks", "deals", "listings", "customers", "supplemental_reports", "other"];
const outcomes = ["listingUpgrades", "connectedCalls", "unansweredCalls", "plannedInspections", "plannedVisits", "recordedVisits", "completedInspections", "completedTasks"];
const isId = value => typeof value === "string" && /^[a-f0-9]{24}$/.test(value);
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isName = value => typeof value === "string" && value.length <= 100 && value.trim().length > 0;
const isTime = value => typeof value === "string" && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;

function invalid() {
  throw new PlatformContractError("CRM_RESULT_INVALID", "Web returned an invalid activity report.", 502);
}

// Only selectors cross from the browser. Web checks live reporting relationships on every request.
export function validActivityReportRef(ref) {
  if (!ref || typeof ref !== "object" || Array.isArray(ref) || ![1, 3, 7, 30].includes(ref.days)) return false;
  const keys = Object.keys(ref).length;
  switch (ref.scope) {
    case "self": return keys === 2;
    case "member": return keys === 3 && isId(ref.memberId);
    case "team": return keys === 2 || (keys === 3 && teamRoles.includes(ref.role));
    default: return false;
  }
}

// The snapshot never contains Web identifiers. Store this marker privately for retries,
// so the same key cannot switch subjects, including people with identical display names.
export function activityReportIntent(ref, topicId, replyTo) {
  return createHash("sha256").update(JSON.stringify([
    ref.scope, ref.days, ref.memberId, ref.role, topicId || null, replyTo || null,
  ])).digest("hex");
}

export function activityReportRoster(data) {
  function person(row, roles) {
    if (!isId(row?.id) || !isName(row.name) || !roles.includes(row.role)) invalid();
    return { id: row.id, name: row.name, role: row.role };
  }
  if (!Array.isArray(data?.members) || data.members.length > 50 ||
      (data.nextCursor !== null && !isId(data.nextCursor))) invalid();
  return {
    self: person(data.self, staffRoles),
    members: data.members.map(row => person(row, teamRoles)),
    nextCursor: data.nextCursor,
  };
}

function metrics(source, keys) {
  if (!keys.every(key => isCount(source?.[key]))) invalid();
  return Object.fromEntries(keys.map(key => [key, source[key]]));
}

export async function readActivityReportCard(client, actorAuthorization, ref) {
  if (!client?.readActivityReport) throw new PlatformContractError("CRM_PROVIDER_UNAVAILABLE", "The Web service is unavailable.", 503);
  const data = await client.readActivityReport({ actorAuthorization, query: ref });
  const team = ref.scope === "team";
  if (data?.version !== 1 || data.scope !== ref.scope || data.days !== ref.days ||
      !isTime(data.from) || !isTime(data.to) || data.from > data.to ||
      !isCount(data.total) || !isCount(data.memberCount) || data.memberCount < 1 ||
      !Array.isArray(data.members) || data.members.length !== (team ? Math.min(data.memberCount, 30) : 0)) invalid();
  if (team) {
    if (data.name !== "" || data.role !== (ref.role || "")) invalid();
  } else if (data.memberCount !== 1 || !isName(data.name) ||
      !(ref.scope === "member" ? teamRoles : staffRoles).includes(data.role)) invalid();
  const counts = metrics(data.counts, categories);
  if (Object.values(counts).reduce((sum, n) => sum + n, 0) !== data.total) invalid();
  const members = data.members.map(row => {
    if (!isName(row?.name) || !teamRoles.includes(row.role) || (ref.role && ref.role !== row.role) || !isCount(row.total)) invalid();
    return { name: row.name, role: row.role, total: row.total };
  });
  return {
    version: 1, scope: data.scope, days: data.days, from: data.from, to: data.to,
    name: data.name, role: data.role, memberCount: data.memberCount, total: data.total,
    counts, outcomes: metrics(data.outcomes, outcomes), members,
  };
}

// Keep push previews generic, without the subject, activity counts or team names.
export const activityReportPreview = card => card.scope === "team" ? "گزارش عملکرد تیم" : "گزارش عملکرد";

export function hydrateActivityReportCard(row, encryption, includeIntent = false) {
  if (!row?.activity_report_json) return {};
  try {
    const { card, intent } = JSON.parse(encryption.decryptText(row.activity_report_json));
    return { activityReportCard: card, ...(includeIntent && { activityReportIntent: intent }) };
  } catch { return {}; }
}
