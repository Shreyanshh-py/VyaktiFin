import Link from "next/link";
import { LogoMark } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 text-center">
      <LogoMark className="mb-8" />
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">404</p>
      <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The route you requested does not exist in VyaktiFin. Return to the landing page or open
        either portal directly.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:opacity-90"
        >
          Back home
        </Link>
        <Link
          href="/customer"
          className="inline-flex h-10 items-center rounded-md border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
        >
          Customer app
        </Link>
        <Link
          href="/bank"
          className="inline-flex h-10 items-center rounded-md border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
        >
          Bank portal
        </Link>
      </div>
    </div>
  );
}
