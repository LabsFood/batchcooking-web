'use client'

import Link from 'next/link'
import { ShoppingBasket } from 'lucide-react'
import { DejaLa } from '@/components/shared/DejaLa'
import OptionalBadge from '@/components/shared/OptionalBadge'
import { useMissionShoppingList, type Booking } from '@/lib/api/bookings'
import { useAisles } from '@/lib/api/referentials'
import { enPartie, partager, quantiteAAcheter } from '@/lib/courses/partage'
import { aisleLabel, displayQuantity } from '@/lib/recipe-fields'
import { TitreCarte } from './TitreCarte'

/** La liste de courses d'une réservation, sans ce que le client a déjà chez lui. */
export function ListeCourses({ booking: b, className }: { booking: Booking; className: string }) {
  const courses = useMissionShoppingList(b.id)
  // Les rayons en vigueur (l'API), dans l'ordre du magasin, à défaut la liste fixe.
  const aisles = useAisles()
  const { aAcheter, chezLeClient } = partager(courses.data?.groups ?? [])
  const total = aAcheter.reduce((n, g) => n + g.lines.length, 0)
  const status = courses.data?.status
  const modifiable =
    !b.shoppingByClient &&
    (status === 'sent' || status === 'update_sent' || status === 'final_received')

  return (
    <div className={className}>
      <TitreCarte
        Icon={ShoppingBasket}
        extra={
          <span className="whitespace-nowrap rounded-full bg-cream-soft px-2.5 py-1 text-xs font-semibold text-ink-mid">
            {b.shoppingByClient ? 'À votre charge' : 'Faites par le batch cooker'}
          </span>
        }
      >
        Liste de courses
      </TitreCarte>

      {courses.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-xl bg-cream-soft" />
          ))}
        </div>
      ) : total + chezLeClient.length === 0 ? (
        <p className="text-sm leading-relaxed text-ink-soft">
          {b.shoppingByClient
            ? 'Pas encore de liste. Elle se calcule depuis les recettes de vos plats, une fois qu’ils sont choisis.'
            : 'Pas encore de liste. Votre batch cooker vous l’envoie à vérifier avant de faire les courses.'}
        </p>
      ) : (
        <>
          {chezLeClient.length > 0 && (
            <p className="mb-3 text-[13px] text-ink-mid">
              {total} produit{total > 1 ? 's' : ''} à acheter · {chezLeClient.length} déjà chez vous
            </p>
          )}
          <div className="space-y-4">
            {aAcheter.map((g) => (
              <div key={g.aisle}>
                {g.aisle && (
                  <p className="mb-2 text-xs font-semibold text-ink-soft">
                    {aisleLabel(g.aisle, aisles)}
                  </p>
                )}
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {g.lines.map((l) => (
                    <li
                      key={`${l.name}|${l.unit}`}
                      className="flex items-center justify-between gap-2.5 rounded-[10px] bg-cream-soft px-3 py-[9px] text-[13px] font-medium"
                    >
                      <span className="min-w-0 text-navy">
                        {l.name}
                        {l.optional && <OptionalBadge />}
                        {enPartie(l) && (
                          <span className="block text-[11px] font-semibold text-mint-ink">
                            Vous en avez {displayQuantity(l.haveQty ?? 0, l.unit)} sur{' '}
                            {displayQuantity(l.qty, l.unit)}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-ink-soft">
                        {displayQuantity(quantiteAAcheter(l), l.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <DejaLa
            titre="Déjà chez vous, pas acheté"
            aide="Pourquoi ces produits sont-ils à part ?"
            lignes={chezLeClient}
          >
            Vous avez indiqué avoir ces produits en quantité suffisante : ils ne sont pas
            achetés. Gardez-les pour la session.
          </DejaLa>
          {modifiable && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href={`/espace-client/courses?session=${b.id}`}
                className="btn btn-primary text-sm"
              >
                Vérifier et modifier ma liste
              </Link>
              <span className="text-xs text-ink-soft">Jusqu’à la version finale</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
