"use client";

import React from "react";
import { RotateCcw, Database, Cpu, ShieldCheck } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { Badge, Button, Card } from "@/components/ui/primitives";

export default function BankSettingsPage() {
  const { resetDemo, loading } = useVyaktiFin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Bank Portal Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Environment adapters, persistence mode, and demonstration controls.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Data Repository Adapter</h2>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Currently running deterministic <strong>DemoRepository</strong> backed by a local store.
            Supply Supabase environment variables (`NEXT_PUBLIC_SUPABASE_URL`,
            `SUPABASE_SERVICE_ROLE_KEY`, `VYAKTIFIN_DATA_PROVIDER=supabase`) and apply{" "}
            <code>supabase/migrations/001_initial_schema.sql</code> to switch to PostgreSQL with RLS.
          </p>
          <div className="mt-3">
            <Badge tone="success">Demo mode active · Zero external deps</Badge>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Conversational LLM Adapter</h2>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Runs the grounded deterministic multilingual fallback engine (English, Hindi, Gujarati)
            by default. Optionally configure <code>VYAKTIFIN_LLM_PROVIDER=openai</code> and{" "}
            <code>OPENAI_API_KEY</code> server-side. Keys are never sent to the browser.
          </p>
          <div className="mt-3">
            <Badge tone="teal">Provider-independent adapter</Badge>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Demo Data Reset</h2>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Restore all 5 customer personas, transactions, consents, fraud cases, journeys, and audit logs to initial seeded state.
        </p>
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={() => void resetDemo()} disabled={loading}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset demo environment
          </Button>
        </div>
      </Card>
    </div>
  );
}
