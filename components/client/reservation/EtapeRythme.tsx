'use client'

import { useId, useState } from 'react'
import { ChoisirDate } from '@/components/client/series/ChoisirDate'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { RYTHMES, type DatePrevue, type Rythme } from '@/lib/api/series'
import { jourLong, maj, rythmeLabel } from '@/lib/client/series'
import { cn } from '@/lib/utils'

/** Cinq lignes au plus (règle des cartes) : la première session, puis quatre dates. */
const DATES_MONTREES = 4

/**
 * « À quel rythme ? » (maquette validée par MajorD le 27/12). Le client voit ses
 * prochaines dates avant de s'engager sur la première, et change celles où le
 * batch cooker n'est pas disponible.
 */
export function EtapeRythme({
  valeur,
  onChange,
  premiere,
  dates,
  deplacees,
  onDeplacer,
  chef,
  offerId,
  joursAvant,
}: {
  /** `null` : une seule fois. */
  valeur: Rythme | null
  onChange: (rythme: Rythme | null) => void
  /** Le début de la première session ; `''` tant qu'aucun créneau n'est choisi. */
  premiere: string
  dates: { chargement: boolean; liste: DatePrevue[] | null }
  /** La date choisie à la place d'un jour prévu, par `plannedOn`. */
  deplacees: Record<string, string>
  onDeplacer: (plannedOn: string, startsAt: string) => void
  chef: { id: string; displayName: string }
  offerId: string
  /** Combien de jours avant chaque session on la confirme. */
  joursAvant: number
}) {
  const nom = useId()
  const [aDeplacer, setADeplacer] = useState<DatePrevue | null>(null)
  const prenom = chef.displayName.split(' ')[0]
  const choix = [
    { regulier: false, titre: 'Une seule fois', detail: 'Cette session, sans suite.' },
    { regulier: true, titre: 'Régulièrement', detail: 'Le même jour, à la même heure.' },
  ]
  const montrees = (dates.liste ?? []).slice(0, DATES_MONTREES)
  const autres = (dates.liste?.length ?? 0) - montrees.length

  return (
    <>
      <div role="radiogroup" aria-label="À quel rythme ?" className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
        {choix.map((c) => {
          const choisi = c.regulier === (valeur !== null)
          return (
            <label
              key={c.titre}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-4 py-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy',
                choisi
                  ? 'border-navy bg-[#FEF6E9] shadow-[inset_0_0_0_1px_theme(colors.navy.DEFAULT)]'
                  : 'border-[rgba(31,42,55,0.14)] bg-paper hover:border-[rgba(31,42,55,0.3)]',
              )}
            >
              <input
                type="radio"
                name={nom}
                checked={choisi}
                onChange={() => onChange(c.regulier ? (valeur ?? 1) : null)}
                className="sr-only"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-navy">{c.titre}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{c.detail}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  'mt-px h-[18px] w-[18px] shrink-0 rounded-full',
                  choisi ? 'border-[5px] border-amber' : 'border-[1.5px] border-[rgba(31,42,55,0.3)]',
                )}
              />
            </label>
          )
        })}
      </div>

      {valeur !== null && (
        <>
          <p className="mb-2 mt-5 text-[13px] font-semibold text-navy">Tous les combien ?</p>
          <div className="grid grid-cols-3 gap-2">
            {RYTHMES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={r === valeur}
                onClick={() => onChange(r)}
                className={cn(
                  'min-h-11 rounded-xl border-[1.5px] px-2 py-2 text-[13px] font-semibold leading-tight transition-colors',
                  r === valeur
                    ? 'border-navy bg-navy text-white'
                    : 'border-[rgba(31,42,55,0.14)] bg-paper text-navy hover:border-navy',
                )}
              >
                {rythmeLabel(r)}
              </button>
            ))}
          </div>

          <p className="mb-1 mt-5 flex items-center gap-1 text-[13px] font-semibold text-navy">
            Vos prochaines dates{' '}
            <InfoPopover label="Que veut dire « créneau gardé » ?">
              Personne d’autre ne peut le prendre. Il ne vous engage à rien tant que vous ne le
              confirmez pas.
            </InfoPopover>
          </p>
          {!premiere ? (
            <p className="py-2 text-[13px] leading-relaxed text-ink-soft">
              Choisissez le jour et l’heure de la première session : les suivantes s’afficheront ici.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              <Ligne jour={premiere} detail="À confirmer avec cette réservation" />
              {dates.chargement ? (
                <li className="py-2">
                  <SkeletonGroup className="space-y-2">
                    <Skeleton className="h-10 rounded-lg" />
                    <Skeleton className="h-10 rounded-lg" />
                  </SkeletonGroup>
                </li>
              ) : dates.liste === null ? (
                <li className="py-3 text-[13px] leading-relaxed text-ink-soft">
                  Les dates suivantes n’ont pas pu être chargées. Vous les retrouverez dans « Mes
                  sessions » après cette réservation.
                </li>
              ) : (
                montrees.map((d) => {
                  const prise = deplacees[d.plannedOn]
                  const manque = !d.available && !prise
                  return (
                    <Ligne
                      key={d.plannedOn}
                      jour={prise ?? d.startsAt}
                      detail={
                        manque ? `${prenom} n’est pas disponible` : 'Créneau gardé, à confirmer plus tard'
                      }
                      alerte={manque}
                      action={
                        manque || prise
                          ? {
                              label: manque ? 'Choisir un autre jour' : 'Changer',
                              onClick: () => setADeplacer(d),
                            }
                          : undefined
                      }
                    />
                  )
                })
              )}
              {autres > 0 && (
                <li className="py-3 text-[13px] text-ink-soft">
                  Et {autres} autre{autres > 1 ? 's' : ''} date{autres > 1 ? 's' : ''}, à voir dans
                  « Mes sessions ».
                </li>
              )}
            </ul>
          )}

          <p className="mt-3 rounded-xl bg-cream-soft px-4 py-3 text-[13px] leading-relaxed text-ink-mid">
            <strong className="font-semibold text-navy">Sans engagement.</strong> Vous confirmez
            chaque session {joursAvant} jours avant, vous la payez après, et vous arrêtez quand vous
            voulez.
          </p>
        </>
      )}

      {aDeplacer && (
        <ChoisirDate
          key={aDeplacer.plannedOn}
          prevue={aDeplacer.startsAt}
          chef={chef}
          offerId={offerId}
          onChoisir={(startsAt) => {
            onDeplacer(aDeplacer.plannedOn, startsAt)
            setADeplacer(null)
          }}
          onClose={() => setADeplacer(null)}
        />
      )}
    </>
  )
}

function Ligne({
  jour,
  detail,
  alerte = false,
  action,
}: {
  jour: string
  detail: string
  alerte?: boolean
  action?: { label: string; onClick: () => void }
}) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 py-2">
      <span>
        <span className={cn('block text-sm font-semibold', alerte ? 'text-ink-soft' : 'text-navy')}>
          {maj(jourLong(jour))}
        </span>
        <span className={cn('block text-xs', alerte ? 'text-amber-ink' : 'text-ink-soft')}>{detail}</span>
      </span>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="min-h-10 text-right text-[13px] font-semibold text-navy underline underline-offset-2"
        >
          {action.label}
        </button>
      )}
    </li>
  )
}
