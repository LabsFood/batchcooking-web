'use client'

import type { ReactNode } from 'react'
import { AlertTriangle, Loader2, Plus, RefreshCw } from 'lucide-react'
import { DishThumb } from '@/components/menu/Avatar'
import { PrepareParArtemis } from '@/components/shared/PrepareParArtemis'
import { cn } from '@/lib/utils'

export interface PlatAffiche {
  id: string
  name: string
  imageUrl: string | null
  detail: string | null
  /** Le batch cooker ne le propose plus. */
  absent?: boolean
  /** Proposé par Artemis, absent de la session d'avant. */
  nouveau?: boolean
}

const LogoArtemis = () => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/LogoOrange.png" alt="" className="h-6 w-6 object-contain" />
)

/**
 * Les plats de la session à confirmer : ceux de la dernière fois, ou le menu
 * qu'Artemis propose. Un menu proposé ne remplace rien tant qu'on ne le garde pas.
 */
export function PlatsSession({
  plats,
  propose,
  prenom,
  enCours,
  manque,
  onDemander,
  onGarder,
  onReprendre,
  onRemplacer,
  onAjouter,
}: {
  plats: PlatAffiche[]
  propose: boolean
  prenom: string
  /** Artemis prépare un menu. */
  enCours: boolean
  /** Le nombre de plats ne tombe pas juste, dit en une phrase. */
  manque: string | null
  onDemander: () => void
  onGarder: () => void
  onReprendre: () => void
  onRemplacer: (id: string) => void
  /** Absent quand la formule est complète. */
  onAjouter?: () => void
}) {
  const artemis = (label: string) => (
    <button
      type="button"
      onClick={onDemander}
      disabled={enCours}
      className="btn btn-outline !px-4 text-[13px] disabled:opacity-60"
    >
      {enCours ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <LogoArtemis />}
      {enCours ? 'Artemis prépare un menu…' : label}
    </button>
  )

  return (
    <section className="card-shell rounded-2xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">
            {propose ? 'Le menu proposé' : 'Vos plats'}
          </h3>
          <p className="text-[13px] text-ink-soft">
            {propose
              ? 'Rien n’est enregistré tant que vous ne le gardez pas.'
              : plats.length > 0
                ? 'Modifiables jusqu’à 72 h avant la session.'
                : `Vous pouvez aussi les choisir plus tard avec ${prenom}.`}
          </p>
        </div>
        {propose ? <PrepareParArtemis /> : artemis('Demander un menu à Artemis')}
      </div>

      <ul className="space-y-2.5">
        {plats.map((plat) => (
          <li
            key={plat.id}
            className={cn(
              'panel flex overflow-hidden',
              plat.absent && 'ring-[1.5px] ring-red-600',
              plat.nouveau && 'ring-[1.5px] ring-amber',
            )}
          >
            <span className="relative w-20 shrink-0 sm:w-28">
              <DishThumb dish={plat} className="absolute inset-0 h-full w-full" />
            </span>
            <div className="flex min-h-20 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3 sm:p-4">
              <div className="min-w-0 flex-1 basis-40">
                <p className="font-display text-base font-bold leading-snug text-navy">{plat.name}</p>
                {plat.absent ? (
                  <p className="mt-1 flex items-start gap-1.5 text-[13px] font-medium leading-relaxed text-red-700">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    {prenom} ne propose plus ce plat. Remplacez-le pour confirmer.
                  </p>
                ) : (
                  plat.detail && (
                    <p
                      className={cn(
                        'mt-0.5 line-clamp-2 text-[13px] leading-relaxed',
                        plat.nouveau ? 'text-mint-ink' : 'text-ink-soft',
                      )}
                    >
                      {plat.detail}
                    </p>
                  )
                )}
              </div>
              <button
                type="button"
                onClick={() => onRemplacer(plat.id)}
                className="btn btn-outline !px-3 text-[13px]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                Remplacer<span className="sr-only"> {plat.name}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>

      {manque && <p className="mt-3 text-[13px] font-medium leading-relaxed text-amber-ink">{manque}</p>}

      {propose ? (
        <Actions>
          <button type="button" onClick={onGarder} className="btn btn-primary">
            Garder ce menu
          </button>
          {artemis('Un autre menu')}
          <button type="button" onClick={onReprendre} className="btn btn-ghost">
            Reprendre mes plats
          </button>
        </Actions>
      ) : (
        onAjouter && (
          <Actions>
            <button type="button" onClick={onAjouter} className="btn btn-outline text-[13px]">
              <Plus className="h-4 w-4" aria-hidden />
              Ajouter un plat
            </button>
          </Actions>
        )
      )}
    </section>
  )
}

const Actions = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 flex flex-wrap gap-2">{children}</div>
)
