import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import MyListings from "../../../src/components/chat/business/MyListings.jsx";
import { setLocale } from "../../../src/i18n/locale.js";

afterEach(() => { vi.restoreAllMocks(); setLocale("en"); });

function reply(listings, currentPage = 1, totalPages = 1, total = listings.length) {
  return Response.json({ listings, pagination: { currentPage, totalPages, total } });
}

test("shows the property's photo and retries sharing the selected reference", async () => {
  const photoUrl = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  const listing = { id: "t1", listingOrigin: "crawler", title: "Garden", photoUrl };
  vi.spyOn(window, "fetch").mockResolvedValueOnce(reply([listing]));
  const share = vi.fn().mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValueOnce(undefined);
  await render(<MyListings onShareListing={share} />);
  await expect.element(page.getByRole("img", {name:"Photo of Garden"})).toHaveAttribute("src", photoUrl);
  const send = page.getByRole("button", {name:"Send Garden to this chat"});
  await send.click();
  await expect.element(page.getByRole("alert")).toBeVisible();
  await send.click();
  expect(share).toHaveBeenCalledTimes(2);
  expect(share).toHaveBeenCalledWith({ id: "t1", listingOrigin: "crawler" });
});

test("search and transaction filters request page one and retain zero-valued prices", async () => {
  const queries = [];
  vi.spyOn(window, "fetch").mockImplementation(async (input, options) => {
    const url = new URL(input, location.origin);
    expect(url.pathname).toBe("/api/integrations/crm/my-listings");
    expect(options.credentials).toBe("include");
    expect(options.cache).toBe("no-store");
    queries.push(Object.fromEntries(url.searchParams));
    if (url.searchParams.get("query") === "ونک" || url.searchParams.has("transaction"))
      return reply([{ id: "b", title: "ونک", listingOrigin: "crawler", transaction: "rent", rent: 0 }]);
    if (url.searchParams.get("page") === "2")
      return reply([{ id: "z", title: "Page two", listingOrigin: "manual" }], 2, 2, 13);
    return reply([{ id: "a", title: "Listing one", listingOrigin: "manual", transaction: "sale", totalPrice: 5000000 }], 1, 2, 13);
  });
  await render(<MyListings />);
  await expect.element(page.getByText("Manually listed", { exact: true })).not.toBeInTheDocument();
  await expect.element(page.getByText("5,000,000 toman", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect.element(page.getByRole("article", { name: "Page two" })).toBeVisible();
  await page.getByRole("searchbox").fill("ونک");
  await expect.element(page.getByRole("article", { name: "ونک" })).toBeVisible();
  expect(queries.at(-1)).toEqual({ page: "1", limit: "12", query: "ونک" });
  await page.getByRole("button", { name: "For rent" }).click();
  await expect.element(page.getByRole("article", { name: "ونک" })).toBeVisible();
  await expect.element(page.getByText("Assigned from crawler", { exact: true })).not.toBeInTheDocument();
  expect(queries.at(-1)).toEqual({ page: "1", limit: "12", query: "ونک", transaction: "rent" });
  await expect.element(page.getByText("0 toman", { exact: true })).toBeVisible();
});

test("an older response cannot replace the active search results", async () => {
  let resolveOlder;
  let oldSignal;
  vi.spyOn(window, "fetch").mockImplementation(async (input, options) => {
    if (!new URL(input, location.origin).searchParams.has("query")) {
      oldSignal = options.signal;
      return new Promise(resolve => { resolveOlder = resolve; });
    }
    return reply([{ id: "b", title: "Fresh result", listingOrigin: "crawler" }]);
  });
  await render(<MyListings />);
  await vi.waitFor(() => expect(resolveOlder).toBeTypeOf("function"));
  await page.getByRole("searchbox").fill("Fresh");
  await expect.element(page.getByRole("article", { name: "Fresh result" })).toBeVisible();
  expect(oldSignal.aborted).toBe(true);
  resolveOlder(reply([{ id: "a", title: "Old result", listingOrigin: "manual" }]));
  await expect.element(page.getByRole("article", { name: "Old result" })).not.toBeInTheDocument();
});

test("a denied request is shown as an error and retry can recover to an empty account", async () => {
  setLocale("fa");
  vi.spyOn(window, "fetch").mockResolvedValueOnce(new Response(null, { status: 403 })).mockResolvedValueOnce(reply([], 1, 0));
  await render(<MyListings />);
  await expect.element(page.getByRole("alert")).toHaveTextContent("برای دیدن آگهی‌ها با حساب مجاز اوج ملک وارد شوید.");
  await page.getByRole("button", { name: "تلاش مجدد" }).click();
  await expect.element(page.getByText("هنوز آگهی‌ای در فهرست شما نیست.")).toBeVisible();
});

test("shows private market suggestions on demand, separate from shareable listing cards", async () => {
  const fetch = vi.spyOn(window, "fetch").mockResolvedValueOnce(Response.json({
    listings: [], pagination: { currentPage: 1, totalPages: 0, total: 0 }, canReadMarketMatches: true,
  })).mockResolvedValueOnce(Response.json({
    version: 1, catalogUrl: "https://web.test/admin/market/catalog",
    matches: [{ url: "https://web.test/admin/market/listing/p_abc", score: 85 }],
  }));
  const share = vi.fn();
  await render(<MyListings onShareListing={share} />);
  const toggle = page.getByRole("button", { name: "Buyer matches" });
  await expect.element(toggle).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(1);
  await toggle.click();
  const link = page.getByRole("link", { name: "Listing 1 · 85% match" });
  await expect.element(link).toHaveAttribute("href", "https://web.test/admin/market/listing/p_abc");
  await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect.element(page.getByRole("link", { name: "Open all listings" })).toHaveAttribute("href", "https://web.test/admin/market/catalog");
  expect(fetch.mock.calls[1][0]).toContain("/api/integrations/crm/market-matches");
  expect(fetch.mock.calls[1][1].cache).toEqual("no-store");
  expect(share).not.toHaveBeenCalled();
  await toggle.click();
  await expect.element(link).not.toBeInTheDocument();
});

test("keeps the buyer panel hidden without a grant and blocks cross-origin suggestions", async () => {
  const account = { listings: [], pagination: { currentPage: 1, totalPages: 0, total: 0 } };
  vi.spyOn(window, "fetch").mockResolvedValueOnce(Response.json(account))
    .mockResolvedValueOnce(Response.json({ ...account, canReadMarketMatches: true }))
    .mockResolvedValueOnce(Response.json({ version: 1, catalogUrl: "https://web.test/admin/market/catalog",
      matches: [{ url: "https://other.invalid/admin/market/listing/abc", score: 85 }] }))
    .mockResolvedValueOnce(Response.json({ version: 1, catalogUrl: "https://web.test/admin/market/catalog", matches: [] }));
  await render(<MyListings />);
  await expect.element(page.getByText("You have no listings yet.")).toBeVisible();
  const toggle = page.getByRole("button", { name: "Buyer matches" });
  await expect.element(toggle).not.toBeInTheDocument();
  await page.getByRole("button", { name: "For sale" }).click();
  await toggle.click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("Could not load buyer matches.");
  await expect.element(page.getByRole("link")).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect.element(page.getByText("No recent buyer matches.")).toBeVisible();
});
