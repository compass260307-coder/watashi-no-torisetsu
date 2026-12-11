"use client";

import { useEffect, useRef } from "react";
import { resolveAcquisitionForSave } from "@/lib/acquisition";
import { trackViaApi } from "@/lib/track";

/**
 * Records one about_viewed per page load (2026-12-11).
 * Sent through /api/event because the Supabase ingest allowlist does not have this name.
 *
 * metadata:
 *   page    "about" (the planned method page will send its own value)
 *   entry   "internal" = came from another page of this site, "external" = from another site,
 *           "direct" = no referrer
 *   source / medium / campaign: same resolution as the diagnosis record (resolveAcquisitionForSave)
 */
export function AboutViewTracker({ page }: { page: string }) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;

    let entry: "internal" | "external" | "direct" = "direct";
    try {
      if (document.referrer) {
        entry = new URL(document.referrer).origin === window.location.origin ? "internal" : "external";
      }
    } catch {
      entry = "external";
    }

    const acq = resolveAcquisitionForSave(window.location.search);
    trackViaApi("about_viewed", {
      page,
      entry,
      source: acq.source,
      medium: acq.medium ?? null,
      campaign: acq.campaign,
    });
  }, [page]);

  return null;
}
