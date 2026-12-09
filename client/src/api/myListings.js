import { apiFetch, sendMessage } from "./chatApi.js";
import { clearCrmTaskIntent, getCrmTaskIntent } from "../utils/crmTaskIdempotency.js";

export async function shareMyListing({ accountKey, username, chatId, listing, topicId, replyToMessageId }) {
  const listingRef = { id: listing.id, origin: listing.listingOrigin };
  const destination = {
    chatId, listingRef, ...(topicId && { topicId }), ...(replyToMessageId && { replyToMessageId }),
  };
  // Reuse the same request after an uncertain acknowledgement, including after reopening the picker.
  const intent = await getCrmTaskIntent({ conversationId: "listing-card", task: { accountKey, ...destination } });
  const response = await sendMessage({ ...destination, username, clientRequestId: intent.key });
  if (!response.ok) throw Object.assign(new Error("Could not share listing"), { status: response.status });
  const message = await response.json();
  if (typeof message?.id !== "string" || !message.id) throw new Error("Missing listing message acknowledgement");
  clearCrmTaskIntent(intent);
  return message;
}

export async function fetchMyListings({ query, transaction, page }, signal) {
  const params = new URLSearchParams({ page: String(page), limit: "12" });
  if (query.trim()) params.set("query", query.trim());
  if (transaction) params.set("transaction", transaction);
  const response = await apiFetch(`/api/integrations/crm/my-listings?${params}`, {
    signal, cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const candidate = body?.error?.requestId || response.headers.get("X-Correlation-Id") || "";
    throw Object.assign(new Error("Could not load listings"), { status: response.status, requestId: /^[A-Za-z0-9._:-]{1,128}$/.test(candidate) ? candidate : "" });
  }
  const data = await response.json();
  if (!Array.isArray(data?.listings) || !Number.isInteger(data.pagination?.currentPage)
    || !Number.isInteger(data.pagination.totalPages) || !Number.isInteger(data.pagination.total)) {
    throw new Error("Invalid listings response");
  }
  return data;
}
