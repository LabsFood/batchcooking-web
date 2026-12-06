'use client'

import { AlertTriangle } from 'lucide-react'
import type { Alerte } from '@/lib/reservation/alertes'

/* ─────────────────────────────────────────────────────────────────────────────
   Prévenir d'un allergène sans bloquer la réservation (retour du 29/11).

   Le client réserve peut-être pour quelqu'un d'autre. L'alerte nomme le plat et
   l'allergène, jamais « un problème » : il coche, ou il retire le plat. L'API garde
   la date de son accord sur ce plat, et le batch cooker voit l'alerte.

   Depuis le 06/12, elle passe en tête de la dernière étape, plat par plat, les
   allergènes en pastilles : on lit d'un coup d'œil ce qui pose question. Elle
   reprend la pastille orange et le fond ambré du rappel de formule.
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
      className="rounded-[14px] border border-amber/35 bg-[#FEF6E9] p-4 sm:px-[18px]"
    >
      <h3 className="flex items-center gap-3 font-display text-[17px] font-bold leading-snug text-navy">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber text-navy"
        >
          <AlertTriangle className="h-5 w-5" strokeWidth={1.8} />
        </span>
        {plusieurs ? `Allergènes : ${alertes.length} plats à vérifier` : 'Allergènes : un plat à vérifier'}
      </h3>

      <ul className="mt-3.5 rounded-xl border border-amber/25 bg-paper px-3.5">
        {alertes.map((a) => (
          <li
            key={a.mealId}
            className="grid grid-cols-1 gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[11rem_1fr] [&+&]:border-t [&+&]:border-[rgba(31,42,55,0.07)]"
          >
            <p className="text-sm font-semibold leading-snug text-navy">{a.name}</p>
            <div>
              {a.allergens.length > 0 && (
                <ul aria-label={`Allergènes de ${a.name} que vous avez déclarés`} className="flex flex-wrap gap-1.5">
                  {a.allergens.map((code) => (
                    <li
                      key={code}
                      className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800"
                    >
                      {libelle(code)}
                    </li>
                  ))}
                </ul>
              )}
              {a.nonVerifie && (
                <p className={`text-xs leading-relaxed text-ink-mid ${a.allergens.length > 0 ? 'mt-1.5' : ''}`}>
                  {a.allergens.length > 0
                    ? 'Ses autres allergènes ne sont pas vérifiés.'
                    : 'Ses allergènes ne sont pas encore vérifiés par le batch cooker.'}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <label className="flex min-h-10 flex-1 cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed text-navy">
          <input
            type="checkbox"
            checked={accepte}
            onChange={(e) => onChange(e.target.checked)}
            className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-navy"
          />
          <span>
            <strong className="font-semibold">J’ai compris, je réserve quand même</strong>, par
            exemple pour une autre personne. Votre batch cooker verra cette alerte.
          </span>
        </label>
        <button
          type="button"
          onClick={onRetirer}
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(31,42,55,0.16)] bg-paper px-3.5 text-[13px] font-semibold text-navy transition-colors hover:border-navy"
        >
          Retirer {plusieurs ? 'ces plats' : 'ce plat'}
        </button>
      </div>
    </section>
  )
}
