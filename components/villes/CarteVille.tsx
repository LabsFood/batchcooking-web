import Link from 'next/link'
import { ArrowRight, MapPin } from 'lucide-react'
import { dessinDe, secteurDe, type PageVille } from '@/lib/villes'

/** La carte d'une ville : son dessin, où l'on va autour, et qui y va. */
export default function CarteVille({ ville, connu }: { ville: PageVille; connu: boolean }) {
  const dessin = dessinDe(ville.slug)
  const { titre, communes, autres } = secteurDe(ville)
  const n = ville.chefCount
  return (
    <Link
      href={`/menu/${ville.slug}`}
      className="group flex h-full flex-col rounded-2xl bg-paper p-3 shadow-[var(--shadow-card)]"
    >
      <span className="block rounded-xl bg-gradient-to-b from-cream-soft to-amber-soft/35 px-4 pb-1 pt-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- un SVG de quelques Ko, rien à redimensionner */}
        <img
          src={dessin.src}
          alt={dessin.sujet ?? ''}
          width={360}
          height={216}
          loading="lazy"
          className="h-auto w-full"
        />
      </span>
      <span className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <h3 className="font-display text-2xl font-bold leading-tight text-navy">{ville.name}</h3>
        {dessin.sujet && (
          <span aria-hidden className="mt-0.5 text-xs text-ink-soft">
            {dessin.sujet}
          </span>
        )}
        <span className="mb-5 mt-4 flex gap-2 text-sm leading-relaxed text-ink-mid">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
          <span>
            <span className="block font-semibold text-navy">{titre}</span>
            {communes}
            {autres > 0 && (
              <span className="whitespace-nowrap font-semibold text-navy">
                {' '}
                et {autres} {autres > 1 ? 'autres' : 'autre'}
              </span>
            )}
          </span>
        </span>
        <span className="mt-auto flex items-center justify-between gap-3 text-sm font-semibold text-navy">
          <span className="tabular-nums">
            {connu ? `${n} batch cooker${n > 1 ? 's' : ''}` : 'Nos batch cookers'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {connu && n === 1 ? 'Voir sa carte' : 'Voir les cartes'}
            {/* action secondaire : la flèche avance de 2 px, 150 ms */}
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden
            />
          </span>
        </span>
      </span>
    </Link>
  )
}
