'use client'

import { useMemo, useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { ApiError } from '@/lib/api/client'
import { apiMessage } from '@/lib/api/messages'
import { useDishes, type Dish } from '@/lib/api/chef-catalog'
import { refLabel, useAllergens } from '@/lib/api/referentials'
import { useSetChefBookingMeals, type Booking } from '@/lib/api/bookings'

/* ─────────────────────────────────────────────────────────────────────────────
   Le batch cooker change les plats d'une prestation (MajorD, 17/12).

   Jusqu'au gel du menu, parmi ses plats publiés. Le client est prévenu, il n'a
   pas à accepter ; le prix ne bouge pas ; un plat gardé garde les portions
   réglées dans la liste de courses. Un plat qui contient un allergène du client,
   ou dont les allergènes ne sont pas vérifiés, l'API le refuse : c'est au
   client seul de l'accepter.

   La liste se lit 5 plats à la fois (règle des listes), avec une recherche.
   ───────────────────────────────────────────────────────────────────────────── */

const PAR_PAGE = 5

/** Le bouton, son info-bulle et la fenêtre. Rien quand le menu ne bouge plus. */
export function ModifierPlats({ booking }: { booking: Booking }) {
  const [ouvert, setOuvert] = useState(false)
  if (booking.menuFrozen || !['pending', 'confirmed'].includes(booking.status)) return null
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="btn btn-outline px-3.5 py-2 text-xs"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden /> Modifier les plats
      </button>
      <InfoPopover label="Que permet « Modifier les plats » ?">
        Jusqu’à 3 jours avant la prestation, vous pouvez changer les plats parmi vos plats
        publiés. Le client en est prévenu. Un plat qui contient un de ses allergènes ne peut
        être choisi que par lui.
      </InfoPopover>
      {ouvert && <Fenetre booking={booking} onClose={() => setOuvert(false)} />}
    </span>
  )
}

function Fenetre({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const toast = useToast()
  const dishes = useDishes()
  const allergens = useAllergens()
  const enregistrer = useSetChefBookingMeals()
  const [choisis, setChoisis] = useState<string[]>(() => (booking.meals ?? []).map((m) => m.mealId))
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [erreur, setErreur] = useState<string | null>(null)

  const publies = useMemo(() => {
    const tous = (dishes.data ?? []).filter((d) => d.status === 'published')
    const mot = q.trim().toLocaleLowerCase('fr')
    return mot ? tous.filter((d) => d.name.toLocaleLowerCase('fr').includes(mot)) : tous
  }, [dishes.data, q])
  const pages = Math.max(1, Math.ceil(publies.length / PAR_PAGE))
  const courante = Math.min(page, pages - 1)
  const visibles = publies.slice(courante * PAR_PAGE, (courante + 1) * PAR_PAGE)

  const basculer = (id: string) =>
    setChoisis((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const allergenesDe = (d: Dish) => {
    if (!d.allergensVerifiedAt) return 'pas encore vérifiés'
    if (d.allergensNone || d.allergens.length === 0) return 'aucun'
    return d.allergens.map((c) => refLabel(allergens, c).toLocaleLowerCase('fr')).join(', ')
  }

  const valider = () => {
    setErreur(null)
    enregistrer.mutate(
      { id: booking.id, mealIds: choisis },
      {
        onSuccess: () => {
          toast.success('Plats enregistrés. Le client est prévenu.')
          onClose()
        },
        onError: (e) => setErreur(refus(e)),
      },
    )
  }

  const personnes = booking.persons ?? null
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={valider}
      pending={enregistrer.isPending}
      error={erreur}
      title="Modifier les plats"
      lead={`Vos plats publiés${
        personnes ? `, cuisinés pour ${personnes} personne${personnes > 1 ? 's' : ''}` : ''
      }. Le client sera prévenu du changement.`}
      confirmLabel={`Enregistrer ${choisis.length} plat${choisis.length > 1 ? 's' : ''}`}
    >
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setPage(0)
        }}
        placeholder="Chercher un plat…"
        aria-label="Chercher un plat"
        className="input-base mt-4"
      />
      {dishes.isPending ? (
        <p className="py-6 text-center text-sm text-ink-soft">Chargement de vos plats…</p>
      ) : visibles.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-soft">
          {q ? 'Aucun plat publié à ce nom.' : 'Aucun plat publié pour l’instant.'}
        </p>
      ) : (
        <ul className="mt-3 space-y-1">
          {visibles.map((d) => {
            const on = choisis.includes(d.id)
            return (
              <li key={d.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => basculer(d.id)}
                  className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left ${
                    on ? 'bg-cream-soft' : 'hover:bg-cream-soft/60'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] ${
                      on ? 'bg-navy text-white' : 'border border-ink-soft/60 bg-paper'
                    }`}
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-navy">{d.name}</span>
                    <span className="block text-xs text-ink-soft">
                      Allergènes : {allergenesDe(d)}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-between text-xs text-ink-soft">
          <span className="tabular-nums">
            {courante * PAR_PAGE + 1}–{Math.min((courante + 1) * PAR_PAGE, publies.length)} sur{' '}
            {publies.length}
          </span>
          <span className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPage(courante - 1)}
              disabled={courante === 0}
              className="btn btn-outline px-3 py-1.5 text-xs disabled:opacity-50"
            >
              Précédents
            </button>
            <button
              type="button"
              onClick={() => setPage(courante + 1)}
              disabled={courante >= pages - 1}
              className="btn btn-outline px-3 py-1.5 text-xs disabled:opacity-50"
            >
              Suivants
            </button>
          </span>
        </div>
      )}
      <p className="mt-3 text-sm font-semibold text-navy tabular-nums">
        {choisis.length} plat{choisis.length > 1 ? 's' : ''} choisi{choisis.length > 1 ? 's' : ''}
      </p>
    </ConfirmDialog>
  )
}

/** Le refus de l'API, en français. */
function refus(e: unknown): string {
  const body = (e instanceof ApiError ? e.body : null) as {
    code?: string
    mealsIncluded?: number
  } | null
  switch (body?.code) {
    case 'MEAL_COUNT_MISMATCH':
      return `La formule comprend ${body.mealsIncluded ?? 'un nombre fixe de'} plats : choisissez-en exactement autant.`
    case 'MENU_FROZEN':
      return 'Le menu est figé : les plats ne changent plus à 3 jours de la prestation.'
    case 'ALLERGEN_CONFLICT':
      return 'Un plat choisi contient un allergène déclaré par le client : lui seul peut l’accepter. Proposez-le-lui dans la messagerie.'
    case 'ALLERGENS_UNVERIFIED':
      return 'Un plat choisi a des allergènes pas encore vérifiés : confirmez-les dans sa fiche, ou proposez-le au client dans la messagerie.'
    case 'BOOKING_LOCKED':
      return 'Cette prestation est déjà en cours : ses plats ne changent plus.'
    default:
      return apiMessage(e)
  }
}
