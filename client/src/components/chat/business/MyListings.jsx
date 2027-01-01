import { useEffect, useRef, useState } from "react";
import { fetchMyListings } from "../../../api/myListings.js";
import { Building2, Close, Search, Send } from "../../../icons/lucide.js";
import { t, useLocale } from "../../../i18n/locale.js";
import MarketMatches from "./MarketMatches.jsx";
import ListingCard from "./ListingCard.jsx";
import "./my-listings.css";

const filters = [["", "All listings"], ["sale", "For sale"], ["rent", "For rent"]];
const initialCriteria = { query: "", transaction: "", page: 1 };
export default function MyListings({ onShareListing }) {
  useLocale();
  const searchRef = useRef(null);
  const statusRef = useRef(null);
  const [criteria, setCriteria] = useState(initialCriteria);
  const [result, setResult] = useState(null);
  const sending = useRef(false);
  const [pendingKey, setPendingKey] = useState("");
  const [failure, setFailure] = useState(null);

  async function share(listing, key) {
    if (sending.current) return;
    sending.current = true;
    setPendingKey(key);
    setFailure(null);
    try {
      await onShareListing({ id: listing.id, listingOrigin: listing.listingOrigin });
    } catch (error) {
      const label = error?.status === 404 || error?.status === 410
        ? "This listing is no longer available."
        : "Could not send the listing. Try again.";
      setFailure({ key, label });
    } finally {
      sending.current = false;
      setPendingKey("");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await fetchMyListings(criteria, controller.signal);
        if (!controller.signal.aborted) setResult({ criteria, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ criteria, error });
      }
    }, criteria.query.trim() ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [criteria]);

  const current = result?.criteria === criteria ? result : null;
  const data = current?.data;
  const error = current?.error;
  const denied = error?.status === 401 || error?.status === 403;
  const filtered = Boolean(criteria.query.trim() || criteria.transaction);

  function selectPage(page) {
    statusRef.current?.focus();
    setCriteria({ ...criteria, page });
  }

  return <>
    {data?.canReadMarketMatches === true && <MarketMatches />}
    <div className="ouj-business-search">
      <Search size={19} aria-hidden="true" />
      <input ref={searchRef} type="search" className="text-base" aria-label={t("Search listings")} placeholder={t("Search listings")}
        value={criteria.query} maxLength={100} onChange={event => setCriteria({ ...criteria, query: event.target.value, page: 1 })} />
      {criteria.query && <button type="button" onClick={() => {
        setCriteria({ ...criteria, query: "", page: 1 }); searchRef.current?.focus();
      }} aria-label={t("Clear search")}><Close size={17} /></button>}
    </div>
    <div className="ouj-business-filters" role="group" aria-label={t("Listing type")}>
      {filters.map(([value, label]) => <button key={value} type="button" aria-pressed={criteria.transaction === value}
        onClick={() => { if (value !== criteria.transaction) setCriteria({ ...criteria, transaction: value, page: 1 }); }}>
        {t(label)}
      </button>)}
    </div>
    <p ref={statusRef} tabIndex={-1} className="ouj-business-count" role="status">
      {data ? t("{count} listings", { count: data.pagination.total }) : !current && t("Loading your listings…")}
    </p>
    {error && <div className="ouj-business-empty">
      <p role="alert">{t(denied ? "An authorized Ouj Melk account is required to view your listings." : "Could not load your listings. Please try again.")}</p>
      {error.requestId && <p>{t("Tracking ID")}: <code dir="ltr">{error.requestId}</code></p>}
      <button type="button" onClick={() => setCriteria({ ...criteria })}>{t("Retry")}</button>
    </div>}
    {data && (data.listings.length ? <div className="property-picker-list">
      {data.listings.map(listing => {
        const key = `${listing.listingOrigin}:${listing.id}`;
        return <ListingCard key={key} listing={listing} picker>
          {onShareListing && <div className="property-card__actions">
            <button type="button" className="property-card__send" disabled={Boolean(pendingKey)}
              aria-label={t("Send {title} to this chat", { title: listing.title || t("Untitled listing") })}
              onClick={() => share(listing, key)}>
              <Send size={16} aria-hidden="true" />
              {t(pendingKey === key ? "Sending…" : "Send to this chat")}
            </button>
            {failure?.key === key && <p role="alert">{t(failure.label)}</p>}
          </div>}
        </ListingCard>;
      })}
    </div> : <div className="ouj-business-empty">
      <Building2 size={27} aria-hidden="true" />
      <p>{t(filtered ? "No listings match your filters." : "You have no listings yet.")}</p>
      {filtered && <button type="button" onClick={() => { setCriteria(initialCriteria); searchRef.current?.focus(); }}>{t("Clear filters")}</button>}
    </div>)}
    {data?.pagination.totalPages > 1 && <nav className="ouj-listings-pagination" aria-label={t("Listing pages")}>
      <button type="button" disabled={data.pagination.currentPage <= 1} onClick={() => selectPage(data.pagination.currentPage - 1)}>{t("Previous page")}</button>
      <span>{t("Page {page} of {pages}", { page: data.pagination.currentPage, pages: data.pagination.totalPages })}</span>
      <button type="button" disabled={data.pagination.currentPage >= data.pagination.totalPages} onClick={() => selectPage(data.pagination.currentPage + 1)}>{t("Next page")}</button>
    </nav>}
  </>;
}
