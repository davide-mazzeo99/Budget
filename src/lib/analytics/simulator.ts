import { average, type MonthlyStats } from '@/lib/analytics/stats'

export type PurchaseVerdict = 'sostenibile' | 'da-valutare' | 'sconsigliata'

export interface PurchaseSimulation {
  amount: number
  monthIncome: number
  monthExpensesBefore: number
  monthExpensesAfter: number
  monthBalanceBefore: number
  monthBalanceAfter: number
  monthGoesNegative: boolean
  savingsRateBefore: number
  savingsRateAfter: number
  netWorthBefore: number
  netWorthAfter: number
  /** Share of current net worth this purchase represents, 0..1 (or more, if it exceeds net worth). */
  netWorthSharePercent: number
  /** Average real monthly savings (€) over the trailing 6 months — the pace used to estimate recovery time. */
  avgMonthlySavings: number
  /** Months of average savings needed to "absorb" this purchase, or null if the average is zero or negative (you'd never recover it by saving at the recent pace). */
  monthsToRecover: number | null
  verdict: PurchaseVerdict
}

/**
 * Projects the effect of a one-off purchase on the current month and on net worth, using the
 * trailing 6-month average savings as the recovery pace. This is a projection off historical
 * averages, not a forecast — a month that's unusually good or bad skews it, which is why the UI
 * always shows it alongside the underlying numbers rather than as a bare verdict.
 */
export function simulatePurchase(
  amount: number,
  currentStats: MonthlyStats,
  prior6Months: MonthlyStats[],
  netWorthBefore: number,
): PurchaseSimulation {
  const monthExpensesAfter = currentStats.expenses + amount
  const monthBalanceBefore = currentStats.income - currentStats.expenses
  const monthBalanceAfter = currentStats.income - monthExpensesAfter
  const monthGoesNegative = monthBalanceAfter < 0
  const savingsRateAfter = currentStats.income > 0 ? monthBalanceAfter / currentStats.income : 0

  const netWorthAfter = netWorthBefore - amount
  const netWorthSharePercent = netWorthBefore > 0 ? amount / netWorthBefore : 1

  const avgMonthlySavings = average(prior6Months.map((s) => s.savings))
  const monthsToRecover = avgMonthlySavings > 0 ? amount / avgMonthlySavings : null

  let verdict: PurchaseVerdict
  if (monthGoesNegative || monthsToRecover === null || monthsToRecover > 3) verdict = 'sconsigliata'
  else if (monthsToRecover > 1) verdict = 'da-valutare'
  else verdict = 'sostenibile'

  return {
    amount,
    monthIncome: currentStats.income,
    monthExpensesBefore: currentStats.expenses,
    monthExpensesAfter,
    monthBalanceBefore,
    monthBalanceAfter,
    monthGoesNegative,
    savingsRateBefore: currentStats.savingsRate,
    savingsRateAfter,
    netWorthBefore,
    netWorthAfter,
    netWorthSharePercent,
    avgMonthlySavings,
    monthsToRecover,
    verdict,
  }
}
