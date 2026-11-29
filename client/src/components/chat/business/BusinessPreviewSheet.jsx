import { I18nProvider } from "react-aria-components";
import { useLocale } from "../../../i18n/locale.js";
import ToolDialog from "../tools/ToolDialog.jsx";
import MyListings from "./MyListings.jsx";
import DailyWorkReport from "./DailyWorkReport.jsx";
import "./business-preview-sheet.css";

export default function BusinessPreviewSheet({ id, view, accountKey, draftRef, onShareListing, onClose }) {
  const locale = useLocale();
  return <I18nProvider locale={locale === "fa" ? "fa-IR" : "en-US"}>
    <ToolDialog id={id} variant="sheet" dragToDismiss title={view === "listings" ? "My listings" : "Daily work report"} onClose={onClose}>
      <div className="ouj-business-preview" dir={locale === "fa" ? "rtl" : "ltr"}>
        {view === "listings" ? <MyListings onShareListing={onShareListing} /> : <DailyWorkReport accountKey={accountKey} draftRef={draftRef} />}
      </div>
    </ToolDialog>
  </I18nProvider>;
}
