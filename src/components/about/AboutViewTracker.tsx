"use client";

import { useEffect, useRef } from "react";
import { resolveAcquisitionForSave } from "@/lib/acquisition";
import { trackViaApi } from "@/lib/track";

/**
 * Records one about_viewed per page load (2026-12-11).
 * Sent through /api/event because the Supabase ingest allowlist does not have this name.
 *
 * metadata:
 *   page    "about" or "about_method" (/about/method, added 2026-12-12)
 *   entry   "internal" = came from another page of this site (full load or Link navigation),
 *           "external" = landed here from another site, "direct" = landed here with no referrer
 *   source / medium / campaign: same resolution as the diagnosis record (resolveAcquisitionForSave)
 */
export function AboutViewTracker({ page }: { page: string }) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;

    const entry = resolveEntry();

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

/**
 * A client-side (Link) navigation keeps document.referrer from the first page load, so the
 * referrer alone reports an in-site move as "direct" or "external". If the document was
 * loaded at a different URL than the current one, this view came from inside the site.
 */
function resolveEntry(): "internal" | "external" | "direct" {
  try {
    const nav = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    if (nav && new URL(nav.name).pathname !== window.location.pathname)
      return "internal";
    if (!document.referrer) return "direct";
    return new URL(document.referrer).origin === window.location.origin
      ? "internal"
      : "external";
  } catch {
    return "direct";
  }
}
