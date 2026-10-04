import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { db } from '@/db/db'
import { ChartCard } from '@/components/dashboard/ChartCard'
import { StatCard } from '@/components/dashboard/StatCard'
import { average, buildMonthlySeries, computeMonthlyStats, lastMonths } from '@/lib/analytics/stats'
import { computeCurrentNetWorth } from '@/lib/analytics/netWorth'
import { computePortfolioSummary } from '@/lib/analytics/portfolio'
import { simulatePurchase, type PurchaseSimulation, type PurchaseVerdict } from '@/lib/analytics/simulator'
import { currentMonth as getCurrentMonth, formatCurrency, formatPercent } from '@/lib/format'
import { parseDecimalInput } from '@/lib/amount'
import type { Account, Category, Holding, Transaction } from '@/types'

function formatMonths(months: number): string {
  if (months < 1) return 'meno di un mese'
  const rounded = Math.round(months * 10) / 10
  return `${rounded.toLocaleString('it-IT')} mes${rounded === 1 ? 'e' : 'i'}`
}

const VERDICT_STYLE: Record<
  PurchaseVerdict,
  { label: string; box: string; text: string; explain: (s: PurchaseSimulation) => string }
> = {
  sostenibile: {
    label: '✅ Spesa sostenibile',
    box: 'bg-emerald-50 dark:bg-emerald-950/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    explain: (s) =>
      `Il mese resta in positivo, e al ritmo di risparmio medio degli ultimi 6 mesi recuperi questa spesa in ${formatMonths(s.monthsToRecover!)}.`,
  },
  'da-valutare': {
    label: '⚠️ Da valutare',
    box: 'bg-amber-50 dark:bg-amber-950/30',
    text: 'text-amber-700 dark:text-amber-400',
    explain: (s) =>
      `Il mese resta in positivo, ma al ritmo di risparmio medio ci vorrebbero circa ${formatMonths(s.monthsToRecover!)} per riassorbirla — valuta se rimandarla o spalmarla.`,
  },
  sconsigliata: {
    label: '🛑 Spesa sconsigliata ora',
    box: 'bg-red-50 dark:bg-red-950/30',
    text: 'text-red-700 dark:text-red-400',
    explain: (s) =>
      s.monthGoesNegative
        ? `Con questa spesa il mese andrebbe in rosso: spenderesti ${formatCurrency(Math.abs(s.monthBalanceAfter))} più di quanto entra.`
        : s.monthsToRecover === null
          ? 'Negli ultimi 6 mesi non hai risparmiato in media, quindi al ritmo attuale non la recupereresti.'
          : `Al ritmo di risparmio medio degli ultimi 6 mesi ci vorrebbero ${formatMonths(s.monthsToRecover)} per riassorbirla — troppo per una spesa di questo tipo.`,
  },
}

export function SimulatorePage() {
  const [amountInput, setAmountInput] = useState('')
  const amount = parseDecimalInput(amountInput)

  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [] as Transaction[])
  const categories = useLiveQuery(() => db.categories.toArray(), [], [] as Category[])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [] as Account[])
  const holdings = useLiveQuery(() => db.holdings.toArray(), [], [] as Holding[])

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const month = getCurrentMonth()

  const currentStats = useMemo(
    () => computeMonthlyStats(transactions, categoryById, month),
    [transactions, categoryById, month],
  )
  const prior6 = useMemo(
    () => buildMonthlySeries(transactions, categoryById, lastMonths(6, month)),
    [transactions, categoryById, month],
  )
  const portfolioValue = useMemo(() => computePortfolioSummary(holdings).totalValue, [holdings])
  const netWorthNow = useMemo(
    () => computeCurrentNetWorth(accounts, transactions, portfolioValue).total,
    [accounts, transactions, portfolioValue],
  )
  const avgMonthlySavingsPreview = useMemo(() => average(prior6.map((s) => s.savings)), [prior6])

  const simulation = useMemo(
    () => (amount > 0 ? simulatePurchase(amount, currentStats, prior6, netWorthNow) : null),
    [amount, currentStats, prior6, netWorthNow],
  )

  return (
    <div className="px-4 pb-24 pt-4">
      <div className="mb-4 flex items-center gap-2">
        <Link
          to="/impostazioni"
          className="tap-target -ml-2 flex items-center justify-center rounded-full text-gray-500 active:bg-gray-200 dark:text-gray-400 dark:active:bg-gray-800"
          aria-label="Indietro"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Simulatore di spesa</h1>
      </div>

      <ChartCard title="Quanto vuoi spendere?" subtitle="Es. un paio di cuffie, un viaggio, un regalo">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold text-gray-300 dark:text-gray-600">€</span>
          <input
            type="text"
            inputMode="decimal"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="0,00"
            autoFocus
            className="w-full border-0 bg-transparent text-3xl font-bold text-gray-900 outline-none dark:text-gray-100"
          />
        </div>
      </ChartCard>

      {!simulation && (
        <p className="mt-6 text-center text-xs text-gray-400">
          Inserisci un importo per vedere come inciderebbe sul mese in corso e sul tuo patrimonio.
          {avgMonthlySavingsPreview !== 0 && (
            <> Il tuo risparmio medio degli ultimi 6 mesi è {formatCurrency(avgMonthlySavingsPreview)}/mese.</>
          )}
        </p>
      )}

      {simulation && (
        <>
          <div className={`mt-4 rounded-2xl p-4 ${VERDICT_STYLE[simulation.verdict].box}`}>
            <p className={`text-sm font-semibold ${VERDICT_STYLE[simulation.verdict].text}`}>
              {VERDICT_STYLE[simulation.verdict].label}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {VERDICT_STYLE[simulation.verdict].explain(simulation)}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <StatCard
              label="Saldo del mese con la spesa"
              value={formatCurrency(simulation.monthBalanceAfter)}
              tone={simulation.monthBalanceAfter >= 0 ? 'emerald' : 'red'}
              hint={`Ora: ${formatCurrency(simulation.monthBalanceBefore)}`}
            />
            <StatCard
              label="Tasso di risparmio con la spesa"
              value={formatPercent(simulation.savingsRateAfter)}
              tone={simulation.savingsRateAfter >= 0.2 ? 'emerald' : simulation.savingsRateAfter >= 0 ? 'amber' : 'red'}
              hint={`Ora: ${formatPercent(simulation.savingsRateBefore)}`}
            />
            <StatCard
              label="Quota del patrimonio"
              value={formatPercent(simulation.netWorthSharePercent)}
              hint={`Patrimonio dopo: ${formatCurrency(simulation.netWorthAfter)}`}
            />
            <StatCard
              label="Tempo di recupero"
              value={simulation.monthsToRecover === null ? '—' : formatMonths(simulation.monthsToRecover)}
              tone={
                simulation.monthsToRecover === null
                  ? 'red'
                  : simulation.monthsToRecover <= 1
                    ? 'emerald'
                    : simulation.monthsToRecover <= 3
                      ? 'amber'
                      : 'red'
              }
              hint={`Risparmio medio: ${formatCurrency(simulation.avgMonthlySavings)}/mese`}
            />
          </div>

          <p className="mt-4 text-center text-[11px] text-gray-400">
            Proiezione basata sulla tua media storica, non una garanzia: un mese fuori norma può cambiare
            parecchio questi numeri.
          </p>
        </>
      )}
    </div>
  )
}
