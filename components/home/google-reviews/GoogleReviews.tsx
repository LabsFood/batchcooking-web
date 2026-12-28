'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { FicheGoogle } from '@/lib/google-reviews'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { fadeUpInView } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { CarteAvisGoogle } from './CarteAvisGoogle'
import { Etoiles } from './Etoiles'
import { DEFILEMENT_MS, noteFr } from './format'

/* ─────────────────────────────────────────────────────────────────────────────
   « Nos avis Google », sur l'accueil juste avant les témoignages (maquette
   validée par MajorD le 16/12, version carrousel).

   La note reste fixe à gauche, les avis défilent à droite : seuls, toutes les
   6 s, et au doigt, aux flèches ou aux points. Le défilement s'arrête au survol,
   au toucher ou au clavier, et n'existe pas en mouvement réduit.

   Les avis ne sont demandés qu'à l'approche de la section, à notre route
   (/api/avis-google), qui les garde 1 h. Pas de réponse, pas d'avis, ou accès
   Business Profile pas encore configuré : la section ne s'affiche pas.
   ───────────────────────────────────────────────────────────────────────────── */

export default function GoogleReviews() {
  const [fiche, setFiche] = useState<FicheGoogle | null>(null)
  const sentinelle = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = sentinelle.current
    if (!el) return
    const ctrl = new AbortController()
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        obs.disconnect()
        fetch('/api/avis-google', { signal: ctrl.signal })
          .then((r) => (r.status === 200 ? (r.json() as Promise<FicheGoogle>) : null))
          .then((f) => f && f.avis.length > 0 && setFiche(f))
          .catch(() => {})
      },
      { rootMargin: '600px 0px' },
    )
    obs.observe(el)
    return () => {
      obs.disconnect()
      ctrl.abort()
    }
  }, [])

  if (!fiche) return <div ref={sentinelle} aria-hidden />
  return <Section fiche={fiche} />
}

function Section({ fiche }: { fiche: FicheGoogle }) {
  const piste = useRef<HTMLDivElement>(null)
  const [actif, setActif] = useState(0)
  const [tenu, setTenu] = useState(false)
  const calme = useReducedMotion()
  const n = fiche.avis.length

  const allerA = useCallback(
    (i: number) => {
      const el = piste.current
      const carte = el?.children[((i % n) + n) % n] as HTMLElement | undefined
      if (!el || !carte) return
      el.scrollTo({ left: carte.offsetLeft - el.offsetLeft, behavior: calme ? 'auto' : 'smooth' })
    },
    [n, calme],
  )

  // L'avis actif suit le défilement, quel qu'en soit l'auteur (doigt, flèche, minuterie).
  const surDefilement = () => {
    const el = piste.current
    if (!el) return
    const largeur = (el.children[0] as HTMLElement | undefined)?.offsetWidth ?? 1
    const fin = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    setActif(fin ? n - 1 : Math.round(el.scrollLeft / (largeur + 20)))
  }

  useEffect(() => {
    if (calme || tenu || n < 2) return
    const t = setInterval(() => allerA(actif >= n - 1 ? 0 : actif + 1), DEFILEMENT_MS)
    return () => clearInterval(t)
  }, [calme, tenu, n, actif, allerA])

  const tenir = () => setTenu(true)
  const relacher = () => setTenu(false)

  return (
    <section id="avis-google" className="section-padding bg-cream-soft" aria-labelledby="avis-google-titre">
      <div className="container-xl">
        {/* slow-out : l'en-tête se pose en 240 ms */}
        <motion.div {...fadeUpInView()} className="mx-auto mb-10 max-w-2xl text-center">
          <h2 id="avis-google-titre" className="h-section">
            Nos avis Google
          </h2>
          <p className="mt-4 leading-relaxed text-ink-mid">
            Ce que nos clients disent de nous sur Google.{' '}
            <InfoPopover label="Comment ces avis sont choisis">
              <b className="text-navy">Comment ces avis sont choisis</b>
              <br />
              Ce sont les {n} avis les plus récents de notre fiche Google, du plus récent au plus
              ancien. Lab’s Food ne les trie pas, ne les modifie pas et n’en retire aucun. Google ne
              vérifie pas les avis, mais supprime les faux quand il les repère.
            </InfoPopover>
          </p>
        </motion.div>

        <div className="mx-auto flex max-w-6xl flex-col gap-5 lg:flex-row lg:items-stretch">
          <Resume fiche={fiche} />

          <div
            className="flex min-w-0 flex-1 flex-col"
            onMouseEnter={tenir}
            onMouseLeave={relacher}
            onFocus={tenir}
            onBlur={relacher}
            onTouchStart={tenir}
          >
            <div
              ref={piste}
              onScroll={surDefilement}
              role="region"
              aria-roledescription="carrousel"
              aria-label="Avis Google"
              className="flex flex-1 snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden lg:[mask-image:linear-gradient(90deg,#000_90%,transparent)]"
            >
              {fiche.avis.map((avis, i) => (
                <div
                  key={avis.id}
                  className="w-[88%] shrink-0 snap-start [&>article]:h-full sm:w-[calc(50%-10px)] lg:w-[calc(46%-10px)]"
                  aria-roledescription="avis"
                  aria-label={`${i + 1} sur ${n}`}
                >
                  <CarteAvisGoogle avis={avis} rang={i} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sous le carrousel, hors de la rangée : la note et les avis gardent la même hauteur. */}
        {n > 1 && (
          <div className="mx-auto mt-6 flex max-w-6xl items-center justify-center gap-5 lg:pl-[340px]">
            <Fleche sens="precedent" onClick={() => { tenir(); allerA(actif - 1) }} />
            <div className="flex items-center gap-1.5">
              {fiche.avis.map((avis, i) => (
                <button
                  key={avis.id}
                  type="button"
                  aria-label={`Avis ${i + 1}`}
                  aria-current={i === actif || undefined}
                  onClick={() => { tenir(); allerA(i) }}
                  className="flex h-6 items-center px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
                >
                  <span
                    className={cn(
                      'block h-2 rounded-full transition-all duration-200',
                      i === actif ? 'w-6 bg-amber' : 'w-2 bg-cream-deep hover:bg-amber-soft',
                    )}
                  />
                </button>
              ))}
            </div>
            <Fleche sens="suivant" onClick={() => { tenir(); allerA(actif + 1) }} />
          </div>
        )}
      </div>
    </section>
  )
}

/* La note : une colonne à gauche du carrousel sur ordinateur, un bandeau sur
   téléphone. La note et les étoiles tiennent sur une ligne, pour que le bloc
   garde la hauteur des avis et que ceux-ci arrivent vite à l’écran. */
function Resume({ fiche }: { fiche: FicheGoogle }) {
  return (
    <div className="flex shrink-0 flex-col rounded-2xl bg-navy p-5 text-white shadow-[var(--shadow-card)] sm:p-6 lg:mb-2 lg:w-[320px]">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-white/75">Note moyenne</p>
      <div className="mt-2 flex items-center gap-4 lg:mt-3">
        {fiche.note != null && (
          <p className="shrink-0">
            <span className="font-display text-5xl font-bold leading-none lg:text-6xl">{noteFr(fiche.note)}</span>
            <span className="ml-1 text-white/80">/ 5</span>
          </p>
        )}
        <div>
          <Etoiles note={fiche.note} />
          {fiche.nombre != null && <p className="mt-1.5 text-sm text-white/85">{fiche.nombre} avis</p>}
        </div>
      </div>
      <div className="hidden min-h-4 flex-1 lg:block" />
      <div className="mt-5 lg:mt-6">
        {fiche.lienLaisserUnAvis && (
          <a
            href={fiche.lienLaisserUnAvis}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-white/50 px-4 py-2.5 text-[13px] font-semibold transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
          >
            Laisser un avis
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        )}
      </div>
      {/* « Voir tous les avis » et le logo Google Maps partagent la dernière ligne. */}
      <div className="mt-3 flex items-center justify-between gap-4">
        {fiche.lienTousLesAvis && (
          <a
            href={fiche.lienTousLesAvis}
            aria-label="Voir tous les avis sur Google Maps"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 py-1 text-[13px] font-semibold underline underline-offset-[3px] hover:text-amber-soft"
          >
            Voir tous les avis
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        {/* Attribution exigée par Google : le logo officiel Google Maps (version blanche du
            pack de Google, non modifiée), 18 px de haut, avec sa marge de dégagement. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/google-maps-logo-white.svg"
          alt="Google Maps"
          width={98}
          height={18}
          className="mx-2.5 mb-[5px] mt-2.5 h-[18px] w-auto shrink-0"
        />
      </div>
    </div>
  )
}

function Fleche({ sens, onClick }: { sens: 'precedent' | 'suivant'; onClick: () => void }) {
  const Icone = sens === 'precedent' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={sens === 'precedent' ? 'Avis précédent' : 'Avis suivant'}
      className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[var(--line-strong)] bg-paper text-ink-mid transition-colors hover:border-amber hover:text-amber-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber active:scale-[0.97]"
    >
      <Icone className="h-5 w-5" aria-hidden />
    </button>
  )
}
