import { useState } from "react";
import { Building2 } from "../../../icons/lucide.js";
import { formatNumber, t, useLocale } from "../../../i18n/locale.js";
import { hasPersian } from "../../../utils/fontUtils.js";
import "./listing-card.css";

const originLabels = { manual: "Manually listed", crawler: "Assigned from crawler" };
const transactions = { sale: "For sale", rent: "For rent" };

export default function ListingCard({ listing, picker = false, children }) {
  const locale = useLocale();
  const [failedPhoto, setFailedPhoto] = useState(null);
  const photo = listing.photoUrl && listing.photoUrl !== failedPhoto ? listing.photoUrl : null;
  const title = listing.title || t("Untitled listing");
  const prices = (listing.transaction === "rent"
    ? [["Deposit", listing.deposit], ["Monthly rent", listing.rent]]
    : [["Sale price", listing.totalPrice]]).filter(([, amount]) => Number.isFinite(amount));
  const facts = [
    listing.location,
    Number.isFinite(listing.area) && t("{area} m²", { area: formatNumber(listing.area) }),
    Number.isFinite(listing.rooms) && t("{rooms} bedrooms", { rooms: formatNumber(listing.rooms) }),
  ].filter(Boolean);
  return <article className={picker ? "ouj-business-listing property-card property-card--picker" : "property-card"} aria-label={title} dir={locale === "fa" ? "rtl" : "ltr"}>
    {photo && <img className="property-card__photo" src={photo} alt={t("Photo of {title}", { title })}
      loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedPhoto(photo)} />}
    <div className="property-card__content">
      <div className="property-card__tags">
        {!photo && <Building2 size={18} aria-hidden="true" />}
        <span className="property-card__origin">{t(originLabels[listing.listingOrigin] || "Unknown origin")}</span>
        {transactions[listing.transaction] && <span>{t(transactions[listing.transaction])}</span>}
      </div>
      <h3 dir="auto" className={hasPersian(title) ? "font-fa" : undefined}>{title}</h3>
      {facts.length > 0 && <p className="property-card__facts">{facts.map((fact, index) =>
        <span key={index}>{index > 0 && " · "}<bdi>{fact}</bdi></span>)}</p>}
      {prices.length > 0 && <dl className="property-card__prices">{prices.map(([label, amount]) =>
        <div key={label}><dt>{t(label)}</dt><dd><bdi>{t("{amount} toman", { amount: formatNumber(amount) })}</bdi></dd></div>)}</dl>}
    </div>
    {children}
  </article>;
}
