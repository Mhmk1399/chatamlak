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

export async function fetchMarketMatches(signal) {
  const response = await apiFetch("/api/integrations/crm/market-matches", { signal, cache: "no-store" });
  if (!response.ok) throw Object.assign(new Error("Could not load market matches"), { status: response.status });
  const result = await response.json();
  const catalog = new URL(result.catalogUrl);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(catalog.hostname) || catalog.hostname.endsWith(".localhost");
  if (result.version !== 1 || catalog.href !== catalog.origin + "/admin/market/catalog"
    || !(catalog.protocol === "https:" || (local && catalog.protocol === "http:"))
    || !Array.isArray(result.matches) || result.matches.length > 8 || result.matches.some(match => {
      const url = new URL(match.url);
      return url.href !== catalog.origin + url.pathname || !/^\/admin\/market\/listing\/(?!(?:divar|kashano)_)[\w-]{1,200}$/i.test(url.pathname)
        || !Number.isInteger(match.score) || match.score < 70 || match.score > 100;
    })) throw new Error("Invalid market matches");
  return result;
}
