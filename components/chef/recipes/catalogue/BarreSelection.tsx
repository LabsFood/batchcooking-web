'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Loader2, Archive, Trash2, X } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import {
  DISH_STATUS_LABEL,
  useArchiveDishes,
  useUnarchiveDishes,
  type Dish,
} from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'

// ── Plats ───────────────────────────────────────────────────────────────────

/** Ce qu'il reste à dire après une suppression : les plats qui n'ont pas pu partir. */
export type Bilan = { supprimes: number; restes: (Dish & { raison: 'lie' | 'echec' })[] }

/** « Tout sélectionner » : les plats affichés, et eux seuls. */
export function ToutChoisir({
  n,
  tous,
  certains,
  onChange,
  className,
}: {
  n: number
  tous: boolean
  certains: boolean
  onChange: (oui: boolean) => void
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = certains && !tous
  }, [certains, tous])
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 text-[13px] font-semibold text-ink-mid ${className ?? ''}`}
    >
      <input
        ref={ref}
        type="checkbox"
        checked={tous}
        onChange={(e) => onChange(e.target.checked)}
        className="case-plat"
      />
      Tout sélectionner
      <span className="font-normal text-ink-soft">
        · {n > 1 ? `les ${n} plats affichés` : 'le plat affiché'}
      </span>
    </label>
  )
}

/* La barre des actions groupées : collée en bas de l'écran tant qu'un plat est
   coché. Marine, pour se détacher de la page sans ajouter de couleur. */
export function BarreSelection({
  n,
  total,
  onToutChoisir,
  onVider,
  aPublier,
  aDepublier,
  onGroupe,
  onSupprimer,
}: {
  n: number
  total: number
  onToutChoisir: () => void
  onVider: () => void
  /** Combien de plats choisis peuvent l'être : un plat incomplet ne se publie pas. */
  aPublier: number
  aDepublier: number
  onGroupe: (geste: 'publier' | 'depublier' | 'archiver') => void
  onSupprimer: () => void
}) {
  const bouton =
    'btn bg-white text-xs text-navy hover:bg-cream-soft disabled:cursor-not-allowed disabled:opacity-45'
  return (
    <div
      role="region"
      aria-label="Plats sélectionnés"
      className="sticky bottom-4 z-30 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-navy px-4 py-2.5 text-sm text-white shadow-[0_18px_40px_-16px_rgba(31,42,55,0.55)]"
    >
      <span role="status" className="font-bold tabular-nums">
        {n} plat{n > 1 ? 's' : ''} sélectionné{n > 1 ? 's' : ''}
      </span>
      {n < total && (
        <button
          type="button"
          onClick={onToutChoisir}
          className="font-semibold underline underline-offset-4 opacity-90 hover:opacity-100"
        >
          Sélectionner les {total} plats affichés
        </button>
      )}
      <button
        type="button"
        onClick={onVider}
        className="font-semibold underline underline-offset-4 opacity-90 hover:opacity-100"
      >
        Tout désélectionner
      </button>
      <div className="flex flex-wrap gap-2 lg:ml-auto">
        <button
          type="button"
          onClick={() => onGroupe('publier')}
          disabled={aPublier === 0}
          title={aPublier === 0 ? 'Aucun de ces plats n’est prêt à être publié' : undefined}
          className={bouton}
        >
          Publier ({aPublier})
        </button>
        <button
          type="button"
          onClick={() => onGroupe('depublier')}
          disabled={aDepublier === 0}
          className={bouton}
        >
          Dépublier ({aDepublier})
        </button>
        <button type="button" onClick={() => onGroupe('archiver')} className={bouton}>
          <Archive className="h-4 w-4" aria-hidden /> Archiver ({n})
        </button>
        <button
          type="button"
          onClick={onSupprimer}
          className="btn bg-white text-xs text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Supprimer ({n})
        </button>
      </div>
    </div>
  )
}

/* Après une suppression refusée : les plats restés, et la seule issue qui leur
   reste, l'archive. Reste affiché jusqu'à ce qu'on le ferme. */
export function BilanRefus({ bilan, onFermer }: { bilan: Bilan; onFermer: () => void }) {
  const toast = useToast()
  const archivage = useArchiveDishes()
  const desarchivage = useUnarchiveDishes()
  const [restes, setRestes] = useState(bilan.restes)
  const lies = restes.filter((d) => d.raison === 'lie')
  const nRestes = restes.length

  const archiver = (cibles: Bilan['restes']) =>
    archivage.mutate(
      cibles.map((d) => d.id),
      {
        onSuccess: (faits) => {
          const n = faits.length
          toast.success(
            n === 1
              ? `« ${cibles.find((d) => d.id === faits[0])?.name ?? ''} » archivé`
              : `${n} plats archivés`,
            'Ils sont rangés tout en bas de la page.',
            {
              label: 'Annuler',
              onClick: () =>
                desarchivage.mutate(
                  cibles
                    .filter((d) => faits.includes(d.id))
                    .map((d) => ({ id: d.id, publie: d.status === 'published' })),
                  {
                    onSuccess: () => toast.success('C’est annulé', 'Les plats sont revenus.'),
                    onError: (e) => toast.error('L’annulation a échoué', apiMessage(e)),
                  },
                ),
            },
          )
          const reste = restes.filter((d) => !faits.includes(d.id))
          if (reste.length === 0) onFermer()
          else setRestes(reste)
        },
        onError: (e) => toast.error('L’archivage a échoué', apiMessage(e)),
      },
    )

  if (nRestes === 0) return null
  const titre =
    bilan.supprimes === 0 && nRestes === 1 && bilan.restes.length === 1
      ? `« ${restes[0].name} » n’a pas pu être supprimé`
      : `${bilan.supprimes} plat${bilan.supprimes > 1 ? 's' : ''} supprimé${bilan.supprimes > 1 ? 's' : ''}, ${nRestes} n’${nRestes > 1 ? 'ont' : 'a'} pas pu l’être`

  return (
    <div
      role="alert"
      className="mt-4 rounded-2xl border border-red-700/15 bg-red-50/60 px-4 py-3.5"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold text-navy">{titre}</p>
          {lies.length > 0 && (
            <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
              {lies.length > 1 ? 'Ils sont liés' : 'Il est lié'} à une prestation ou à une
              offre sur-mesure et {lies.length > 1 ? 'doivent' : 'doit'} rester pour elle.
              {lies.length > 1 ? ' Archivez-les : ils quittent' : ' Archivez-le : il quitte'} vos
              plats et le site, et {lies.length > 1 ? 'rejoignent' : 'rejoint'} les archives en
              bas de page.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer le bilan"
          className="-m-1.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-white hover:text-navy"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <ul className="mt-2">
        {restes.map((d) => (
          <li
            key={d.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-red-700/10 py-2"
          >
            <span className="font-display text-[15px] font-bold text-navy">{d.name}</span>
            <span className="text-[13px] text-ink-mid">
              {DISH_STATUS_LABEL[d.status]} ·{' '}
              {d.raison === 'lie'
                ? 'lié à une prestation ou une offre'
                : 'la suppression a échoué, réessayez'}
            </span>
            {d.raison === 'lie' && (
              <button
                type="button"
                onClick={() => archiver([d])}
                disabled={archivage.isPending}
                className="btn btn-outline ml-auto text-xs disabled:opacity-55"
              >
                <Archive className="h-4 w-4" aria-hidden /> Archiver
              </button>
            )}
          </li>
        ))}
      </ul>
      {lies.length > 1 && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => archiver(lies)}
            disabled={archivage.isPending}
            className="btn bg-navy text-xs text-white hover:bg-navy/90 disabled:opacity-55"
          >
            {archivage.isPending && (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
            )}
            Archiver les {lies.length} plats
          </button>
        </div>
      )}
    </div>
  )
}
