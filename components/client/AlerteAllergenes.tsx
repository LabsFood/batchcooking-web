'use client'

import { AlertTriangle } from 'lucide-react'
import type { Alerte } from '@/lib/reservation/alertes'

/* ─────────────────────────────────────────────────────────────────────────────
   Prévenir d'un allergène sans bloquer la réservation (retour du 29/11).

   Le client réserve peut-être pour quelqu'un d'autre. L'alerte nomme le plat et
   l'allergène, jamais « un problème » : il coche, ou il retire le plat. L'API garde
   la date de son accord sur ce plat, et le batch cooker voit l'alerte.
   ───────────────────────────────────────────────────────────────────────────── */

export function AlerteAllergenes({
  alertes,
  accepte,
  libelle,
  onChange,
  onRetirer,
}: {
  alertes: Alerte[]
  /** La case est cochée pour toutes les alertes affichées. */
  accepte: boolean
  /** Code d'allergène → nom lisible. */
  libelle: (code: string) => string
  onChange: (accepte: boolean) => void
  onRetirer: () => void
}) {
  if (alertes.length === 0) return null
  const plusieurs = alertes.length > 1

  return (
    <section
      // Une nouvelle alerte (le refus de l'API) s'annonce : elle arrive après un clic.
      role="alert"
      className="rounded-2xl border border-amber/60 bg-amber-soft/60 p-4"
    >
      <p className="flex items-center gap-2 font-display text-base font-bold text-navy">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
        {plusieurs ? `Allergènes : ${alertes.length} plats à vérifier` : 'Allergènes : un plat à vérifier'}
      </p>
      <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-navy">
        {alertes.map((a) => (
          <li key={a.mealId}>
            <strong className="font-semibold">{a.name}</strong>
            {a.allergens.length > 0 && (
              <>
                {a.allergens.length > 1
                  ? ' contient des allergènes que vous avez déclarés : '
                  : ' contient un allergène que vous avez déclaré : '}
                {a.allergens.map(libelle).join(', ')}.
              </>
            )}
            {a.nonVerifie &&
              (a.allergens.length > 0
                ? ' Ses autres allergènes ne sont pas vérifiés.'
                : ' : ses allergènes ne sont pas encore vérifiés par le batch cooker.')}
          </li>
        ))}
      </ul>
      <label className="mt-3 flex min-h-10 cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed text-navy">
        <input
          type="checkbox"
          checked={accepte}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0"
        />
        <span>
          <strong className="font-semibold">J’ai compris, je réserve quand même</strong>, par
          exemple pour une autre personne. Votre batch cooker verra cette alerte.
        </span>
      </label>
      <button
        type="button"
        onClick={onRetirer}
        className="mt-1 min-h-10 text-[13px] font-semibold text-navy underline underline-offset-2"
      >
        Retirer {plusieurs ? 'ces plats' : 'ce plat'} de ma sélection
      </button>
    </section>
  )
}
