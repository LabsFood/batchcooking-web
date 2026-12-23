'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { ChiffresFoyer } from '@/components/client/statistiques/ChiffresFoyer'
import { bookingPortions, useMyBookings, type Booking } from '@/lib/api/bookings'

/* ──────────────────────────────────────────────────────────────────────────────
   Mes statistiques. Les chiffres viennent de `GET /me/household-stats` ; le
   graphique par semaine, de `GET /me/bookings`. Seules les sessions réalisées
   comptent.
   ────────────────────────────────────────────────────────────────────────────── */

/** Les sept dernières semaines ISO, et ce qui y a été cuisiné. */
function parSemaine(prestations: Booking[], depuis: Date) {
  const semaines: { week: string; meals: number }[] = []
  for (let i = 6; i >= 0; i -= 1) {
    const fin = new Date(depuis)
    fin.setDate(depuis.getDate() - i * 7)
    const debut = new Date(fin)
    debut.setDate(fin.getDate() - 6)
    const meals = prestations
      .filter((b) => {
        const d = new Date(b.startsAt)
        return d >= debut && d <= fin
      })
      .reduce((n, b) => n + bookingPortions(b), 0)
    semaines.push({
      week: fin.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      meals,
    })
  }
  return semaines
}

export default function StatistiquesPage() {
  const query = useMyBookings({ limit: 100 })
  const toutes = query.data?.data ?? []

  const terminees = toutes.filter(
    (b) => b.status === 'completed' || b.status === 'delivered',
  )

  /* Une seule lecture de l'heure : comparer des dates pendant le rendu avec
     `Date.now()` rendrait l'écran impur. */
  const [aujourdhui] = useState(() => new Date())
  const semaines = parSemaine(terminees, aujourdhui)
  const max = Math.max(...semaines.map((w) => w.meals)) || 1

  return (
    <div className="space-y-6">
      <ChiffresFoyer />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bars chart */}
        <section className="panel p-5 lg:col-span-2 lg:p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            {/* Une portion = un repas pour une personne : ce sont eux qui sont comptés. */}
            <h3 className="panel-title">Repas cuisinés par semaine</h3>
            <span className="text-xs text-ink-soft">Sept dernières semaines</span>
          </div>

          {/*
            Chaque colonne prend toute la hauteur, et la barre grandit dans la
            zone au-dessus du libellé. Avant, la colonne n'avait pas de hauteur :
            un pourcentage n'y voulait rien dire, et toutes les barres restaient
            à leurs 8 px de plancher, quelle que soit la semaine.
          */}
          <ol className="flex h-48 items-stretch gap-2 lg:gap-3">
            {semaines.map((w) => {
              const h = Math.round((w.meals / max) * 100)
              return (
                <li key={w.week} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 flex-col items-center justify-end">
                    <span
                      className={`mb-1 text-sm font-semibold tabular-nums ${
                        w.meals > 0 ? 'text-navy' : 'text-ink-soft'
                      }`}
                    >
                      {w.meals}
                    </span>
                    <div
                      className={`w-full rounded-t-lg ${w.meals > 0 ? 'bg-amber' : 'bg-cream-deep'}`}
                      style={{ height: w.meals > 0 ? `${Math.max(h, 4)}%` : 2 }}
                    />
                  </div>
                  <span className="truncate text-xs text-ink-soft">{w.week.replace('.', '')}</span>
                </li>
              )
            })}
          </ol>
        </section>

        {/* Reserve next session CTA */}
        <section
          className="bg-navy text-white rounded-3xl p-6 relative overflow-hidden"
        >
          <div className="relative">
            <p className="font-display text-2xl font-bold leading-tight">
              Une nouvelle semaine, une cuisine nouvelle.
            </p>
            <p className="text-white/65 text-sm mt-3 leading-relaxed">
              Continuez d’explorer le monde par vos plats. Les cartes de la semaine sont
              renouvelées chaque lundi.
            </p>
            <Link
              href="/espace-client/menus"
              className="btn btn-amber mt-5"
            >
              Réserver une session
              <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
