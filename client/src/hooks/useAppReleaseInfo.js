import { useCallback, useEffect, useState } from "react";
import { fetchAppInfo } from "../api/appMetaApi.js";

async function parseJsonResponse(response, fallbackMessage) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    throw new Error(payload?.error || fallbackMessage);
  }
  return payload;
}

export function useAppReleaseInfo() {
  const [appInfo, setAppInfo] = useState(null);
  const [appInfoLoading, setAppInfoLoading] = useState(true);
  const [appInfoError, setAppInfoError] = useState("");

  const loadAppInfo = useCallback(async () => {
    setAppInfoLoading(true);
    setAppInfoError("");
    try {
      const response = await fetchAppInfo();
      const payload = await parseJsonResponse(
        response,
        "Unable to load app information.",
      );
      setAppInfo(payload);
      return payload;
    } catch (error) {
      setAppInfoError(
        String(error?.message || "Unable to load app information."),
      );
      return null;
    } finally {
      setAppInfoLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAppInfo();
  }, [loadAppInfo]);

  return {
    appInfo,
    appInfoLoading,
    appInfoError,
    loadAppInfo,
  };
}
