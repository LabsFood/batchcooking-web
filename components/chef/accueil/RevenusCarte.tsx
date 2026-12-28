'use client'

import Link from 'next/link'
import { TriangleAlert } from 'lucide-react'
import { Decomposition } from '@/components/chef/argent/Decomposition'
import { useMois } from '@/components/chef/revenus/useMois'
import { Skeleton } from '@/components/shared/Skeleton'
import type { Booking } from '@/lib/api/bookings'
import { eurosDits, eurosExacts } from '@/lib/chef/argent'
import { nomDuMois } from '@/lib/chef/mois'
import { MICRO_ALERT_RATIO, MICRO_CEILING_EUR } from '@/lib/chef/states'
import { cn } from '@/lib/utils'
import { aParis } from '@/lib/time'

/** Ce que les clients ont payé ce mois-ci, ce qui en est encaissé, et le plafond de l'année. */
export function RevenusCarte({
  prestations,
  aVenir,
  annee,
  chargement,
}: {
  prestations: Booking[]
  aVenir: number
  annee: number
  chargement: boolean
}) {
  const mois = useMois()
  // Ce qui est entré, pas ce que la prestation rapportera une fois payée en entier.
  const netAnnee =
    prestations
      .filter((b) => b.paidCents && aParis(b.startsAt).getFullYear() === annee)
      .reduce((n, b) => n + (b.collectedNetCents ?? 0), 0) - mois.fraisCesuAnnee
  const ratio = netAnnee / 100 / MICRO_CEILING_EUR
  const alerte = ratio >= MICRO_ALERT_RATIO

  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Revenus</h2>
        <Link href="/espace-chef/revenus" className="panel-link hit">
          Détail
        </Link>
      </div>
      <div className="px-5 pb-5 pt-3 lg:px-6 lg:pb-6">
        {mois.chargement ? (
          <>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-1 h-9 w-36" />
            <Skeleton className="mt-2 h-12 w-48" />
          </>
        ) : mois.explique ? (
          <>
            <p className="text-sm text-ink-mid">
              Payé par vos clients en {nomDuMois(mois.explique.mois)}
            </p>
            <p className="mt-1 font-display text-3xl font-bold leading-tight tabular-nums text-amber-ink">
              {eurosDits(mois.explique.prix.ttcCents)}{' '}
              <span className="font-sans text-sm font-semibold text-ink-mid">TTC</span>
            </p>
            <Decomposition
              className="mt-2"
              prix={mois.explique.prix}
              net="Net encaissé"
              frais={
                mois.explique.fraisCesuCents > 0 && (
                  <p>Frais CESU −{eurosExacts(mois.explique.fraisCesuCents)}</p>
                )
              }
            />
          </>
        ) : (
          <p className="text-sm leading-relaxed text-ink-mid">
            Aucun paiement reçu ce mois-ci.
          </p>
        )}

        <dl className="mt-4 divide-y divide-[var(--line)] border-t border-[var(--line)]">
          <Ligne label={`Net encaissé en ${annee}`} loading={chargement || mois.chargement}>
            {eurosDits(netAnnee)}
          </Ligne>
          <Ligne label="Prestations à venir" loading={chargement}>
            {aVenir}
          </Ligne>
        </dl>

        {/* Le plafond de la micro-entreprise : une jauge, parce que c'est une limite. */}
        <div className="mt-4 border-t border-[var(--line)] pt-4">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink-mid">Plafond micro-entreprise</span>
            <span className="font-semibold tabular-nums text-navy">{Math.round(ratio * 100)} %</span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-cream-deep"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(1, ratio) * 100)}
            aria-label="Part du plafond de la micro-entreprise atteinte"
          >
            <div
              className={cn('h-full rounded-full', alerte ? 'bg-[var(--bad-ink)]' : 'bg-mint-ink')}
              style={{ width: `${Math.min(100, ratio * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-relaxed tabular-nums text-ink-soft">
            Sur {MICRO_CEILING_EUR.toLocaleString('fr-FR')} € par an, d’après vos seules
            prestations Lab’s Food.
          </p>
          {alerte && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-[var(--bad-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--bad-ink)]">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Vous approchez du plafond. Au-delà, votre régime fiscal change.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function Ligne({
  label,
  children,
  loading,
}: {
  label: string
  children: React.ReactNode
  loading?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-ink-mid">{label}</dt>
      {loading ? (
        <Skeleton className="h-5 w-16" />
      ) : (
        <dd className="shrink-0 text-sm font-semibold tabular-nums text-navy">{children}</dd>
      )}
    </div>
  )
}
