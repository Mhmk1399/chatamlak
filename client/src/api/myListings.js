import { apiFetch } from "./chatApi.js";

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
