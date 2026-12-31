import { useState } from "react";
import { I18nProvider } from "react-aria-components";
import { t, useLocale } from "../../../i18n/locale.js";
import { Activity, ScrollText } from "../../../icons/lucide.js";
import ToolDialog from "../tools/ToolDialog.jsx";
import MyListings from "./MyListings.jsx";
import DailyWorkReport from "./DailyWorkReport.jsx";
import AutomaticReport from "./AutomaticReport.jsx";
import "./business-preview-sheet.css";

export default function BusinessPreviewSheet({ id, view, accountKey, draftRef, onShare, onClose }) {
  const locale = useLocale();
  const [manual, setManual] = useState(false);
  const [sharing, setSharing] = useState(false);
  return <I18nProvider locale={locale === "fa" ? "fa-IR" : "en-US"}>
    <ToolDialog id={id} variant="sheet" dragToDismiss title={view === "listings" ? "My binder" : "Work report"} onClose={onClose}>
      <div className="ouj-business-preview" dir={locale === "fa" ? "rtl" : "ltr"}>
        {view === "listings" ? <MyListings onShareListing={({ id, listingOrigin }) => onShare({ listingRef: { id, origin: listingOrigin } })} /> : <>
          <div className="report-switch" role="group" aria-label={t("Work report")}>
            <button type="button" aria-pressed={!manual} onClick={() => setManual(false)}>
              <Activity size={18} aria-hidden="true" />{t("Automatic report")}
            </button>
            <button type="button" aria-pressed={manual} disabled={sharing} onClick={() => setManual(true)}>
              <ScrollText size={18} aria-hidden="true" />{t("Supplemental form")}
            </button>
          </div>
          {manual ? <DailyWorkReport accountKey={accountKey} draftRef={draftRef} />
            : <AutomaticReport onShare={onShare} sharing={sharing} setSharing={setSharing} />}
        </>}
      </div>
    </ToolDialog>
  </I18nProvider>;
}
