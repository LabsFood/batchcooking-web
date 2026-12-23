'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertTriangle, Check } from 'lucide-react'
import { DishThumb } from '@/components/menu/Avatar'
import type { AllergyCard, AssistantMenuDraft, AssistantReply } from '@/lib/api/menu-assistant'
import { enumere } from '@/lib/client/menu-semaine'
import { cn } from '@/lib/utils'

/** Un « : » ou un « » » ne commence jamais une ligne. */
const insecable = (texte: string) =>
  texte.replace(/ ([:;?!»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

/** « **mot** » en gras ; le reste est du texte, jamais du HTML. */
export function Paragraphes({ textes }: { textes: string[] }) {
  return (
    <>
      {textes.map((texte, i) => (
        <p key={i} className="text-[15px] leading-relaxed text-ink">
          {insecable(texte).split('**').map((morceau, j) =>
            j % 2 ? (
              <strong key={j} className="font-semibold text-navy">
                {morceau}
              </strong>
            ) : (
              morceau
            ),
          )}
        </p>
      ))}
    </>
  )
}

export function BulleClient({ texte }: { texte: string }) {
  return (
    <div className="ml-auto w-fit max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-md bg-navy px-4 py-3 text-[15px] leading-relaxed text-white">
      {texte}
    </div>
  )
}

export function BulleArtemis({ children, large }: { children: ReactNode; large?: boolean }) {
  return (
    <div
      className={cn(
        'w-fit max-w-[88%] space-y-2.5 rounded-2xl rounded-bl-md border border-[var(--line)] bg-paper px-4 py-3',
        large && 'w-full sm:max-w-[30rem]',
      )}
    >
      {children}
    </div>
  )
}

/** Le plat qui vient d'entrer au menu, tel qu'il y est. */
export function PlatsChanges({ changes }: { changes: AssistantReply['changes'] }) {
  return (
    <ul className="space-y-2">
      {changes.map(({ day, dish }) => (
        <li
          key={dish.id}
          className="flex items-center overflow-hidden rounded-xl border border-[var(--line-strong)]"
        >
          <DishThumb dish={dish} className="h-16 w-16 shrink-0" />
          <div className="min-w-0 p-2.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-amber-ink">
              Ajouté{day && ` · ${day}`}
            </p>
            <p className="mt-0.5 font-display text-[15px] font-bold leading-snug text-navy">
              {dish.name}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Un menu entier proposé d'un coup : chaque plat peut être décoché avant de le prendre. */
export function MenuPropose({
  menu,
  close,
  occupe,
  onPrendre,
  onModifier,
  children,
}: {
  menu: AssistantMenuDraft
  close?: boolean
  occupe: boolean
  onPrendre: (mealIds: string[]) => void
  onModifier: () => void
  /** Ce qu'il y a à savoir avant de le prendre : sous la liste, au-dessus des boutons. */
  children?: ReactNode
}) {
  const [retires, setRetires] = useState<string[]>([])
  const gardes = menu.dishes.filter((plat) => !retires.includes(plat.mealId))
  return (
    <>
      <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line-strong)]">
        {menu.dishes.map((plat) => (
          <li key={plat.mealId}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
              <input
                type="checkbox"
                className="case-plat"
                checked={!retires.includes(plat.mealId)}
                disabled={close || occupe}
                onChange={(e) =>
                  setRetires((ids) =>
                    e.target.checked
                      ? ids.filter((id) => id !== plat.mealId)
                      : [...ids, plat.mealId],
                  )
                }
              />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-snug text-navy">
                  {plat.name}
                </span>
                <span className="block text-[13px] leading-snug text-ink-soft">{plat.why}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {children}
      {menu.allUsed && (
        <p className="flex w-fit items-center gap-1.5 rounded-2xl bg-mint px-3 py-1.5 text-[13px] font-semibold leading-snug text-mint-ink">
          <Check className="h-4 w-4 shrink-0" aria-hidden />
          Tout votre frigo est utilisé, rien ne reste entamé.
        </p>
      )}
      {!close && retires.length > 0 && (
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Les plats décochés sont remplacés par d’autres qui conviennent à votre foyer.
        </p>
      )}
      {!close && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          <button
            type="button"
            className="btn btn-amber"
            disabled={occupe}
            onClick={() => onPrendre(gardes.map((plat) => plat.mealId))}
          >
            Mettre ce menu
          </button>
          <button type="button" className="btn btn-outline" disabled={occupe} onClick={onModifier}>
            Modifier
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Une allergie nommée dans un message n'entre jamais dans le profil sans ce clic, et
 * n'est jamais passée sous silence. Le texte du consentement est montré tant que la
 * version en vigueur n'a pas été acceptée (donnée de santé, RGPD art. 9).
 */
export function CarteAllergie({
  card,
  paragraphs,
  consenti,
  close,
  occupe,
  onConfirmer,
  onAnnuler,
}: {
  card: AllergyCard
  paragraphs: string[]
  consenti: boolean
  close?: boolean
  occupe: boolean
  onConfirmer: () => void
  onAnnuler: () => void
}) {
  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Allergie à confirmer"
        className="space-y-2.5 rounded-2xl border border-red-700 bg-red-50 px-4 py-3.5"
      >
        <p className="flex items-start gap-2 text-[15px] font-semibold leading-snug text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Allergie à confirmer : {enumere(card.labels)}
        </p>
        <Paragraphes textes={paragraphs} />
        {!consenti && !close && (
          <p className="text-[13px] leading-relaxed text-ink-mid">{card.consent.text}</p>
        )}
        {!close && (
          <div className="flex flex-wrap gap-2 pt-0.5">
            <button type="button" className="btn btn-amber" disabled={occupe} onClick={onConfirmer}>
              Confirmer l’allergie
            </button>
            <button type="button" className="btn btn-outline" disabled={occupe} onClick={onAnnuler}>
              Annuler
            </button>
          </div>
        )}
      </div>
      <p className="px-1 text-[13px] leading-relaxed text-ink-soft">
        L’assistant peut ajouter une allergie, jamais en retirer : pour en retirer une, passez par{' '}
        <Link href="/espace-client/profil" className="font-semibold text-navy underline underline-offset-2">
          votre profil
        </Link>
        .
      </p>
    </div>
  )
}

/** Trois points le temps de la lecture : seul mouvement de l'écran, coupé en mouvement réduit. */
export function EnTrainDeLire() {
  return (
    <div
      role="status"
      className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md border border-[var(--line)] bg-paper px-4 py-4"
    >
      <span className="sr-only">Artemis lit votre message</span>
      {[0, 150, 300].map((delai) => (
        <span
          key={delai}
          aria-hidden
          style={{ animationDelay: `${delai}ms` }}
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-soft motion-reduce:animate-none"
        />
      ))}
    </div>
  )
}
