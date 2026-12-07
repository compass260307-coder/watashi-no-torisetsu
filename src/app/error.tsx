"use client";

import { useEffect } from "react";
import { ErrorScreenBeacon } from "@/components/ErrorScreenBeacon";
import { AppErrorScreen } from "@/components/ErrorScreens";
import { isChunkLoadError } from "@/lib/chunk-load-error";
import { errorScreenDetails } from "@/lib/error-screen-tracking";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkLoadError(error);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <ErrorScreenBeacon
        kind="error"
        extra={errorScreenDetails(error, chunkError)}
      />
      <AppErrorScreen
        chunkError={chunkError}
        onRetry={() => (chunkError ? window.location.reload() : reset())}
      />
    </>
  );
}
