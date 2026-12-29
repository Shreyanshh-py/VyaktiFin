"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/primitives";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
        Something went wrong
      </p>
      <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground">
        Unable to load this view
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Try refreshing the view. Your demo data remains safe locally.
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={reset}>Retry</Button>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-md border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
        >
          Return home
        </Link>
      </div>
    </div>
  );
}
