import { useEffect, useId, useState } from "react";
import { fetchMarketMatches } from "../../../api/myListings.js";
import { ChevronDown } from "../../../icons/lucide.js";
import { formatNumber, t, useLocale } from "../../../i18n/locale.js";

function MatchLinks() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchMarketMatches(controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ error });
    });
    return () => controller.abort();
  }, [attempt]);
  if (!result) return <p role="status">{t("Loading buyer matches…")}</p>;
  if (result.error) {
    const denied = [401, 403].includes(result.error.status);
    return <>
      <p role="alert">{t(denied ? "Buyer matches are unavailable for this account." : "Could not load buyer matches.")}</p>
      {!denied && <button type="button" onClick={() => { setResult(null); setAttempt(attempt + 1); }}>{t("Retry")}</button>}
    </>;
  }
  const { catalogUrl, matches } = result.data;
  return <>
    <p>{t(matches.length ? "Only you can see these suggestions. Open a listing in Ouj Melk." : "No recent buyer matches.")}</p>
    {matches.map(({ url, score }, index) => <a href={url} key={url} target="_blank" rel="noopener noreferrer">
      {t("Listing {number} · {score}% match", { number: formatNumber(index + 1), score: formatNumber(score) })}
    </a>)}
    <a href={catalogUrl} target="_blank" rel="noopener noreferrer">{t("Open all listings")}</a>
  </>;
}

export default function MarketMatches() {
  useLocale();
  const [expanded, setExpanded] = useState(false);
  const panel = useId();
  return <section className="ouj-buyer-matches">
    <button type="button" aria-expanded={expanded} aria-controls={panel} onClick={() => setExpanded(!expanded)}>
      {t("Buyer matches")}
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    <div id={panel} hidden={!expanded}>{expanded && <MatchLinks />}</div>
  </section>;
}
