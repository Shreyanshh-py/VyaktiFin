"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { assessFinancialStress } from "@/services/intelligence/financial-stress-engine";
import { formatINR, formatPct, clamp } from "@/lib/utils";
import { Badge, Button, Card } from "@/components/ui/primitives";
import type { FinancialFeatures } from "@/types/domain";

/**
 * Interactive What-If Financial Simulator powered by the real deterministic
 * financial stress heuristic (`vyaktifin-stress-v1.4.0`). Zero mock outputs.
 */
export function WhatIfSimulator({ features }: { features: FinancialFeatures }) {
  const [expenseCutPct, setExpenseCutPct] = useState(0);
  const [extraIncome, setExtraIncome] = useState(0);
  const [newEmi, setNewEmi] = useState(0);

  const sim = useMemo(() => {
    const baseIncome = features.avgMonthlyIncome;
    const baseExpenses = features.recent30DayExpenses;
    const simIncome = Math.max(0, baseIncome + extraIncome);
    const simExpenses = Math.max(0, baseExpenses * (1 - expenseCutPct / 100) + newEmi);
    const simSavings = simIncome - simExpenses;
    const simSavingsRate = simIncome > 0 ? (simSavings / simIncome) * 100 : 0;
    const simEmi = features.emiCommitments + newEmi;
    const simEmiRatio = simIncome > 0 ? (simEmi / simIncome) * 100 : 0;
    const simGrowth =
      features.prior30DayExpenses > 0
        ? ((simExpenses - features.prior30DayExpenses) / features.prior30DayExpenses) * 100
        : 0;
    const simBufferMonths =
      simExpenses > 0 ? (features.currentBalance + Math.max(0, simSavings) * 3) / simExpenses : 6;

    const simulatedFeatures: FinancialFeatures = {
      ...features,
      avgMonthlyIncome: simIncome,
      recent30DayExpenses: simExpenses,
      monthlySavings: simSavings,
      savingsRatePct: simSavingsRate,
      savingsRateDeltaPct: simSavingsRate - features.previousSavingsRatePct,
      emiCommitments: simEmi,
      emiToIncomeRatioPct: simEmiRatio,
      expenseGrowthPct: simGrowth,
      availableBalanceMonths: simBufferMonths,
    };

    const stress = assessFinancialStress({ features: simulatedFeatures });

    const savingsPts = simIncome > 0 ? clamp((simSavingsRate / 30) * 35, 0, 35) : 18;
    const bufferPts = clamp((simBufferMonths / 3) * 25, 0, 25);
    const emiPts = simIncome > 0 ? clamp(((50 - simEmiRatio) / 50) * 25, 0, 25) : 20;
    const stabPts = simIncome > 0 ? clamp(15 - Math.max(0, simGrowth) * 0.4, 0, 15) : 10;
    const healthScore = Math.round(clamp(savingsPts + bufferPts + emiPts + stabPts, 0, 100));

    const lendingSuppressed =
      stress.level === "elevated" || (stress.level === "watch" && simEmiRatio >= 30);

    return {
      simSavings,
      simSavingsRate,
      simEmiRatio,
      simBufferMonths,
      stress,
      healthScore,
      annualProjection: simSavings * 12,
      lendingSuppressed,
    };
  }, [features, expenseCutPct, extraIncome, newEmi]);

  const modified = expenseCutPct > 0 || extraIncome > 0 || newEmi > 0;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">What-if scenario simulator</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Test spending adjustments, added income, or a new EMI using the live stress model.
          </p>
        </div>
        {modified && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setExpenseCutPct(0);
              setExtraIncome(0);
              setNewEmi(0);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <label className="block text-xs">
            <div className="flex justify-between font-medium text-foreground">
              <span>Trim monthly expenses</span>
              <span className="tabular-nums text-primary">{expenseCutPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={2}
              value={expenseCutPct}
              onChange={(e) => setExpenseCutPct(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-600"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between font-medium text-foreground">
              <span>Extra monthly income</span>
              <span className="tabular-nums text-primary">+{formatINR(extraIncome)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={30000}
              step={2000}
              value={extraIncome}
              onChange={(e) => setExtraIncome(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-600"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between font-medium text-foreground">
              <span>Add hypothetical loan EMI</span>
              <span className="tabular-nums text-amber-600 dark:text-amber-400">
                +{formatINR(newEmi)}/mo
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20000}
              step={1000}
              value={newEmi}
              onChange={(e) => setNewEmi(Number(e.target.value))}
              className="mt-2 w-full accent-amber-600"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/35 p-4 lg:col-span-6">
          <div>
            <div className="text-[11px] text-muted-foreground">Projected health score</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {sim.healthScore}
              <span className="text-xs font-normal text-muted-foreground">/100</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Stress band</div>
            <div className="mt-1.5">
              <Badge
                tone={
                  sim.stress.level === "elevated"
                    ? "warning"
                    : sim.stress.level === "watch"
                      ? "info"
                      : "success"
                }
              >
                {sim.stress.level}
              </Badge>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Savings rate</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
              {formatPct(sim.simSavingsRate)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">EMI / income ratio</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
              {formatPct(sim.simEmiRatio)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">12-month surplus</div>
            <div className={`mt-0.5 text-sm font-semibold tabular-nums ${sim.annualProjection >= 0 ? "text-primary" : "text-red-600 dark:text-red-400"}`}>
              {formatINR(sim.annualProjection)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Lending offers</div>
            <div className="mt-0.5 text-xs font-medium text-foreground">
              {sim.lendingSuppressed ? "Paused automatically" : "Eligible to evaluate"}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
