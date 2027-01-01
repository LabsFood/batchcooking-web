import Link from 'next/link'
import { MenusLoading } from './EtatsMenus'

/** Ce qu'on sait d'un batch cooker avant que le navigateur ait lu sa carte. */
export interface CarteServie {
  nom: string
  href: string
  ville?: string | null
  /** Quelques plats de sa carte, par leur nom. */
  plats?: string[]
}

/**
 * Le temps que les cartes arrivent : le squelette, avec le nom, le lien et
 * quelques plats de chaque batch cooker. C'est aussi ce que lit un moteur, qui
 * ne trouvait que « Lecture des cartes… » dans le HTML servi (30/12).
 */
export function CartesEnAttente({ cartes }: { cartes: CarteServie[] }) {
  if (cartes.length === 0) return <MenusLoading />
  return (
    <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {cartes.map((c) => (
        <li key={c.href} className="flex h-[30rem] flex-col rounded-2xl bg-paper p-5">
          <Link href={c.href} className="font-display text-xl font-bold text-navy">
            {c.nom}
          </Link>
          {c.ville && <p className="mt-1 text-sm text-ink-mid">{c.ville}</p>}
          {c.plats && c.plats.length > 0 && (
            <ul className="mt-4 space-y-1.5 text-sm text-ink">
              {c.plats.map((plat) => (
                <li key={plat} className="truncate">
                  {plat}
                </li>
              ))}
            </ul>
          )}
          <span
            aria-hidden
            className="mt-4 flex-1 animate-pulse rounded-xl bg-cream-deep motion-reduce:animate-none"
          />
        </li>
      ))}
    </ul>
  )
}
