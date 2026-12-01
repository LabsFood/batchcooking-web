'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, type LucideIcon } from 'lucide-react'

/* ─────────────────────────────────────────────────────────────────────────────
   Ce qui attend un geste, en tête de liste (refonte du 01/12).

   Une seule chose : la plus urgente. Lister tout étouffait la page (retour de
   MajorD). Les autres sont un lien qui applique le filtre « À faire ». Le bouton
   ambre du bandeau est le seul bouton plein de la vue.

   Dégradé ambre doux vers la crème : la profondeur vient de la palette, sans
   ornement.
   ───────────────────────────────────────────────────────────────────────────── */

export function BandeauAFaire({
  Icon,
  titre,
  children,
  action,
  autres,
}: {
  Icon: LucideIcon
  titre: string
  children: ReactNode
  action: { label: string; href?: string; onClick?: () => void }
  /** Les autres choses à faire : un lien vers le filtre, jamais une liste. */
  autres?: { n: number; voir: () => void }
}) {
  const bouton = 'btn btn-amber w-full shrink-0 justify-center sm:w-auto'
  return (
    <section
      aria-label="À faire"
      className="flex flex-col gap-4 rounded-2xl border border-[rgba(154,91,0,0.18)] bg-[linear-gradient(100deg,#FDF0D5_0%,#FBF4E6_60%,#FBFCFD_100%)] px-5 py-4 sm:flex-row sm:items-center"
    >
      <span
        aria-hidden
        className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper text-amber-ink sm:flex"
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[17px] font-bold text-navy">{titre}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-mid">
          {children}
          {autres && autres.n > 0 && (
            <>
              {' '}
              <button
                type="button"
                onClick={autres.voir}
                className="whitespace-nowrap font-semibold text-navy underline underline-offset-[3px] hover:text-amber-ink"
              >
                {autres.n === 1 ? '1 autre à traiter' : `${autres.n} autres à traiter`}
              </button>
            </>
          )}
        </p>
      </div>
      {action.href ? (
        <Link href={action.href} onClick={action.onClick} className={bouton}>
          {action.label}
          <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
        </Link>
      ) : (
        <button type="button" onClick={action.onClick} className={bouton}>
          {action.label}
          <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
        </button>
      )}
    </section>
  )
}
