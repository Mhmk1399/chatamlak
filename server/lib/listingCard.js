import { PlatformContractError } from "./crmTaskCommand.js";

export function validListingRef(ref) {
  return ref && typeof ref === "object" && !Array.isArray(ref) &&
    Object.keys(ref).every(key => key === "id" || key === "origin") &&
    typeof ref.id === "string" && /^[a-f0-9]{24}$/.test(ref.id) &&
    (ref.origin === "manual" || ref.origin === "crawler");
}

export function sharesListing(card, ref) {
  return !!card && card.id === ref.id && card.listingOrigin === ref.origin;
}

function safePhoto(value) {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export async function readOwnedListing(client, actorAuthorization, ref) {
  if (!client?.readListings) throw new PlatformContractError("CRM_PROVIDER_UNAVAILABLE", "The Web service is unavailable.", 503);
  const { listing } = await client.readListings({ actorAuthorization, query: ref }) || {};
  if (!sharesListing(listing, ref)) throw new PlatformContractError("CRM_RESULT_INVALID", "Web returned an invalid listing.", 502);
  const text = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) || null : null;
  const number = value => Number.isFinite(value) && value >= 0 ? value : null;
  return {
    id: ref.id, listingOrigin: ref.origin, title: text(listing.title, 240) || "آگهی ملک",
    transaction: ["sale", "rent"].includes(listing.transaction) ? listing.transaction : null,
    location: text(listing.location, 240), area: number(listing.area), rooms: number(listing.rooms),
    totalPrice: number(listing.totalPrice), deposit: number(listing.deposit), rent: number(listing.rent),
    photoUrl: safePhoto(listing.photoUrl),
  };
}

// Keep message text usable for existing search, reply, and notification previews.
export const listingPreview = card => "آگهی ملک · " + card.title;

export function hydrateListingCard(row, encryption) {
  if (!row?.listing_card_json) return {};
  try { return { listingCard: JSON.parse(encryption.decryptText(row.listing_card_json)) }; }
  catch { return {}; }
}
