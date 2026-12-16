'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { AvisGoogle } from '@/lib/google-reviews'
import { cn } from '@/lib/utils'
import { Etoiles } from './Etoiles'
import { moisDeVisite } from './format'

/* Un avis Google, tel que Google le donne. Ce que Google impose et qui est ici :
   l'auteur (photo, nom vers son profil), le lien vers l'avis sur Google Maps,
   le mois de la visite (France). Un avis traduit le dit, avec l'original à un
   clic. Un long avis est coupé à 4 lignes et s'ouvre en entier sur place :
   le texte n'est jamais réécrit. */

const TONS = ['bg-navy', 'bg-mint-ink', 'bg-amber-ink', 'bg-ink-mid']

export function CarteAvisGoogle({ avis, rang }: { avis: AvisGoogle; rang: number }) {
  const [ouvert, setOuvert] = useState(false)
  const [voirOriginal, setVoirOriginal] = useState(false)
  const [coupe, setCoupe] = useState(false)
  const texteRef = useRef<HTMLParagraphElement>(null)

  const texte = voirOriginal && avis.original ? avis.original : avis.texte

  // « Lire la suite » seulement si le texte dépasse vraiment les 4 lignes.
  useLayoutEffect(() => {
    const el = texteRef.current
    if (el && !ouvert) setCoupe(el.scrollHeight > el.clientHeight + 1)
  }, [texte, ouvert])

  return (
    <article className="flex h-full flex-col rounded-2xl border border-[var(--line)] bg-paper p-5 shadow-[var(--shadow-card)] sm:p-6">
      <header className="flex items-center gap-3">
        {avis.auteur.photo ? (
          // Photo servie par Google, jamais recopiée chez nous (pas d'optimiseur Next).
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avis.auteur.photo}
            alt=""
            width={40}
            height={40}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white',
              TONS[rang % TONS.length],
            )}
          >
            {avis.auteur.nom.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {avis.auteur.profil ? (
            <a
              href={avis.auteur.profil}
              target="_blank"
              rel="noopener noreferrer"
              className="block truncate text-sm font-bold text-navy underline decoration-[var(--line-strong)] underline-offset-[3px] hover:decoration-amber"
            >
              {avis.auteur.nom}
            </a>
          ) : (
            <p className="truncate text-sm font-bold text-navy">{avis.auteur.nom}</p>
          )}
          {avis.quand && <p className="mt-0.5 text-xs text-ink-soft">{avis.quand}</p>}
        </div>
        <Etoiles note={avis.note} className="shrink-0" />
      </header>

      {texte && (
        <p
          ref={texteRef}
          lang={voirOriginal ? undefined : 'fr'}
          className={cn(
            'mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-mid',
            !ouvert && 'line-clamp-4',
          )}
        >
          {texte}
        </p>
      )}
      {(coupe || ouvert) && (
        <button
          type="button"
          onClick={() => setOuvert((o) => !o)}
          aria-expanded={ouvert}
          className="mt-1.5 self-start text-[13px] font-semibold text-amber-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
        >
          {ouvert ? 'Réduire' : 'Lire la suite'}
        </button>
      )}

      <div className="flex-1" />

      {avis.traduit && avis.original && (
        <p className="mt-3 text-xs text-ink-soft">
          {voirOriginal ? 'Texte d’origine · ' : 'Traduit par Google · '}
          <button
            type="button"
            onClick={() => setVoirOriginal((v) => !v)}
            className="font-semibold text-ink-mid underline underline-offset-2 hover:text-navy"
          >
            {voirOriginal ? 'Voir la traduction' : 'Voir l’original'}
          </button>
        </p>
      )}

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[var(--line)] pt-3 text-xs text-ink-soft">
        {avis.visite ? <span>Visite : {moisDeVisite(avis.visite)}</span> : <span />}
        <span>
          {avis.lienMaps && (
            <a
              href={avis.lienMaps}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-ink-mid underline underline-offset-2 hover:text-navy"
            >
              Voir sur Google Maps
            </a>
          )}
        </span>
      </footer>
    </article>
  )
}
