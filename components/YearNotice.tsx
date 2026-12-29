"use client";

import { useEffect, useState } from "react";
import { calendarYear, getActiveYear, setActiveYear } from "@/lib/store";
import { IconAlert } from "./Icons";

export const YEAR_EVENT = "menetekel:year";

/**
 * Shown when the page on screen is not on the current year, so a payment is
 * never put in the wrong year unnoticed. That happens when an earlier year was
 * picked in Settings, or when the app was left open over New Year.
 */
export default function YearNotice() {
  const [shown, setShown] = useState<number | null>(null); // the year the page is on
  const [today, setToday] = useState<number | null>(null);

  useEffect(() => {
    const read = () => { setShown(getActiveYear()); setToday(calendarYear()); };
    const check = () => setToday(calendarYear());
    read();
    const t = setInterval(check, 60_000);
    window.addEventListener(YEAR_EVENT, read);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(t);
      window.removeEventListener(YEAR_EVENT, read);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  if (shown === null || today === null || shown === today) return null;
  return (
    <div className="shell year-notice">
      <div className="banner banner-warn" role="status">
        <IconAlert />
        <span>You are working in <b>{shown}</b>. Payments recorded now go into {shown}.</span>
        <button type="button" className="btn btn-line btn-sm" onClick={() => { setActiveYear(today); window.location.reload(); }}>
          Go to {today}
        </button>
      </div>
    </div>
  );
}
