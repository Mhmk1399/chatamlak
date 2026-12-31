import { apiFetch, sendMessage } from "./chatApi.js";
import { clearCrmTaskIntent, getCrmTaskIntent } from "../utils/crmTaskIdempotency.js";

export async function fetchReportRoster(cursor, signal) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const response = await apiFetch(`/api/integrations/crm/activity-report${query}`, { signal, cache: "no-store" });
  if (!response.ok) throw Object.assign(new Error("Report roster unavailable"), { status: response.status });
  const data = await response.json();
  if (!data?.self?.id || !Array.isArray(data.members)) throw new Error("Invalid report roster");
  return data;
}

export async function shareBusinessCard({ accountKey, username, chatId, listingRef, activityReportRef, topicId, replyToMessageId }) {
  const destination = {
    chatId, ...(listingRef ? { listingRef } : { activityReportRef }),
    ...(topicId && { topicId }), ...(replyToMessageId && { replyToMessageId }),
  };
  // Keep the request key across an uncertain acknowledgement, even if the sheet was reopened.
  const conversationId = listingRef ? "listing-card" : "activity-report";
  const intent = await getCrmTaskIntent({ conversationId, task: { accountKey, ...destination } });
  const response = await sendMessage({ ...destination, username, clientRequestId: intent.key });
  if (!response.ok) throw Object.assign(new Error("Could not share card"), { status: response.status });
  const message = await response.json();
  if (typeof message?.id !== "string" || !message.id) throw new Error("Missing message acknowledgement");
  clearCrmTaskIntent(intent);
  return message;
}
