'use client'

import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { countryLabel } from '@/lib/chef/countries'
import { refLabel, useDiets } from '@/lib/api/referentials'
import {
  DISH_STATUS_LABEL,
  checkPhoto,
  publishBlockers,
  useCreateMenu,
  useDeleteMenu,
  useDuplicateMenu,
  useDeleteMenuPhoto,
  useMenuPhoto,
  useMenus,
  usePublishMenu,
  useUpdateMenu,
  type Dish,
  type Menu,
  type MenuDish,
  type SuggestedMenuDish,
} from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'
import { Empty, Failure, TabSkeleton } from './Etats'
import { MenuForm } from './MenuForm'
import { STATUS_STYLE } from './constantes'

// ── Menus ───────────────────────────────────────────────────────────────────

export function MenusTab({
  query,
  dishes,
}: {
  query: ReturnType<typeof useMenus>
  dishes: Dish[]
}) {
  const toast = useToast()
  const create = useCreateMenu()
  const [composing, setComposing] = useState(false)

  if (query.isPending) return <TabSkeleton layout="cartes" />
  if (query.isLoadingError) return <Failure onRetry={() => query.refetch()} what="vos menus" />

  const menus = query.data ?? []

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-mid">
          {menus.length === 0
            ? 'Aucune carte pour l’instant.'
            : `${menus.length} carte${menus.length > 1 ? 's' : ''}`}
        </p>
        <button
          onClick={() => setComposing((v) => !v)}
          className="btn btn-primary text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Nouvelle carte
        </button>
      </div>

      {composing && (
        <MenuForm
          dishes={dishes}
          submitLabel="Créer la carte"
          pending={create.isPending}
          onCancel={() => setComposing(false)}
          onSubmit={(input) =>
            create.mutate(input, {
              onSuccess: (menu) => {
                setComposing(false)
                toast.success(
                  `Carte « ${menu.title} » créée`,
                  'En brouillon : publiez-la quand elle vous convient.',
                )
              },
              onError: (e) =>
                toast.error(
                  'La carte n’a pas été créée',
                  apiMessage(e),
                ),
            })
          }
        />
      )}

      {menus.length === 0 && !composing ? (
        <Empty
          icon={UtensilsCrossed}
          title="Composez votre première carte"
          text="Une carte rassemble vos plats pour une semaine. C’est elle que le client voit sur la page des menus."
        />
      ) : (
        <ul className="mt-4 space-y-4">
          {menus.map((m) => (
            <MenuCard key={m.id} menu={m} dishes={dishes} />
          ))}
        </ul>
      )}
    </section>
  )
}

function MenuCard({ menu, dishes }: { menu: Menu; dishes: Dish[] }) {
  const toast = useToast()
  const update = useUpdateMenu()
  const publish = usePublishMenu()
  const remove = useDeleteMenu()
  const duplicate = useDuplicateMenu()
  const photo = useMenuPhoto()
  const removePhoto = useDeleteMenuPhoto()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  /** Le geste qu'on s'apprête à faire, le temps de le confirmer. */
  const [geste, setGeste] = useState<'publier' | 'depublier' | 'supprimer' | null>(null)

  const style = STATUS_STYLE[menu.status]
  const brouillons = menu.dishes.filter((d) => d.status !== 'published')
  // Publier la carte publie ses brouillons : chacun doit être Prête et publiable.
  const incompletes = brouillons.filter((d) => publishBlockers(d).length > 0)

  function pickPhoto(file: File | null) {
    setPhotoError(null)
    if (!file) return
    const probleme = checkPhoto(file)
    if (probleme) {
      setPhotoError(probleme)
      return
    }
    photo.mutate(
      { id: menu.id, file },
      {
        onSuccess: () => toast.success('Photo de couverture mise à jour'),
        onError: () => toast.error('La photo n’a pas été envoyée', 'Rien n’a changé.'),
      },
    )
  }

  function basculer(publier: boolean) {
    publish.mutate(
      { id: menu.id, publish: publier },
      {
        onSuccess: () => {
          setGeste(null)
          if (publier) {
            toast.success(
              `« ${menu.title} » est publiée`,
              'Les plats de la carte le sont aussi.',
            )
          } else {
            toast.info(`« ${menu.title} » n’est plus visible`, undefined, {
              label: 'Annuler',
              onClick: () =>
                publish.mutate(
                  { id: menu.id, publish: true },
                  {
                    onSuccess: () =>
                      toast.success('C’est annulé', `« ${menu.title} » est de nouveau publiée.`),
                    onError: (e) => toast.error('L’annulation a échoué', apiMessage(e)),
                  },
                ),
            })
          }
        },
        onError: (e) =>
          toast.error(
            publier ? 'La publication a été refusée' : 'La dépublication a échoué',
            apiMessage(e),
          ),
      },
    )
  }

  return (
    <li className="overflow-hidden rounded-2xl bg-paper">
      <div className="flex flex-wrap items-start gap-4 p-5">
        <label
          htmlFor={`menu-photo-${menu.id}`}
          className="group relative flex h-20 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-cream-soft"
        >
          {menu.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async" src={menu.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-ink-soft" aria-hidden />
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-navy/70 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
            {photo.isPending ? '…' : menu.imageUrl ? 'Changer' : 'Couverture'}
          </span>
          <input
            id={`menu-photo-${menu.id}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => pickPhoto(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display text-lg font-bold leading-tight text-navy">
              {menu.title}
            </span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.text}`}>
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
              {DISH_STATUS_LABEL[menu.status]}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-ink-soft">
            {menu.period === 'month' ? 'Carte du mois · ' : 'Carte de la semaine · '}
            {menu.dishes.length} plat{menu.dishes.length > 1 ? 's' : ''}
            {menu.shoppingIncluded ? ' · courses incluses' : ' · sans courses'}
          </p>
          {menu.pitch && (
            <p className="mt-1.5 max-w-prose text-[13px] leading-relaxed text-ink-mid">
              {menu.pitch}
            </p>
          )}
          {menu.imageUrl && (
            <button
              onClick={() =>
                removePhoto.mutate(menu.id, {
                  onError: () => toast.error('La photo n’a pas été retirée'),
                })
              }
              disabled={removePhoto.isPending}
              className="hit mt-1.5 text-xs text-ink-soft underline-offset-2 hover:text-red-700 hover:underline"
            >
              Retirer la couverture
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            className="btn btn-outline text-xs"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Modifier
          </button>
          {menu.status === 'published' ? (
            <button
              onClick={() => setGeste('depublier')}
              disabled={publish.isPending}
              className="btn btn-outline text-xs"
            >
              Dépublier
            </button>
          ) : (
            <button
              onClick={() => setGeste('publier')}
              disabled={publish.isPending || menu.dishes.length === 0}
              className="btn btn-primary text-xs disabled:opacity-50"
            >
              {publish.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Publier
            </button>
          )}
          <button
            onClick={() =>
              duplicate.mutate(menu.id, {
                onSuccess: (copy) =>
                  toast.success(
                    `« ${copy.title} » créée en brouillon`,
                    'Les mêmes plats, dans le même ordre : aucun plat n’est copié.',
                  ),
                onError: (e) => toast.error('La copie a échoué', apiMessage(e)),
              })
            }
            disabled={duplicate.isPending}
            className="btn btn-outline text-xs"
          >
            {duplicate.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            Dupliquer
          </button>
          <button
            onClick={() => setGeste('supprimer')}
            aria-label={`Supprimer ${menu.title}`}
            className="text-ink-soft hover:text-red-700"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {photoError && (
        <p role="alert" className="px-5 pb-2 text-[13px] text-red-700">
          {photoError}
        </p>
      )}

      {editing && (
        <div className="px-5 pb-5">
          <MenuForm
            initial={menu}
            dishes={dishes}
            submitLabel="Enregistrer"
            pending={update.isPending}
            onCancel={() => setEditing(false)}
            onSubmit={(patch) =>
              update.mutate(
                { id: menu.id, patch },
                {
                  onSuccess: (saved) => {
                    setEditing(false)
                    toast.success(`« ${saved.title} » mise à jour`)
                  },
                  onError: (e) => toast.error('La carte n’a pas été modifiée', apiMessage(e)),
                },
              )
            }
          />
        </div>
      )}

      {menu.dishes.length > 0 && (
        <div className="border-t border-[rgba(31,42,55,0.07)] px-5 py-3">
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="hit inline-flex items-center gap-1.5 text-xs font-semibold text-ink-mid hover:text-navy"
          >
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            {open ? 'Masquer les plats' : `Voir les ${menu.dishes.length} plats`}
          </button>
          {open && (
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {menu.dishes.map((d) => (
                <MenuDishRow key={d.id} dish={d} />
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Publier */}
      <ConfirmDialog
        open={geste === 'publier'}
        onClose={() => setGeste(null)}
        onConfirm={() => basculer(true)}
        pending={publish.isPending}
        title={`Publier « ${menu.title} » ?`}
        lead={`La carte devient visible des clients de votre zone, avec ses ${menu.dishes.length} plat${menu.dishes.length > 1 ? 's' : ''}.`}
        detail={
          brouillons.length > 0
            ? `${brouillons.length} de ces plats ${brouillons.length > 1 ? 'sont encore en brouillon : ils seront publiés' : 'est encore en brouillon : il sera publié'} avec la carte.`
            : 'Vous pourrez la dépublier à tout moment.'
        }
        confirmLabel="Publier la carte"
      >
        {incompletes.length > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-soft/60 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#8B6200]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {incompletes.length === 1
              ? `« ${incompletes[0].name} » n’est pas encore Prête : la carte sera refusée tant qu’il ne l’est pas.`
              : `${incompletes.length} plats ne sont pas encore Prêts : la carte sera refusée tant qu’ils ne le sont pas.`}
          </p>
        )}
      </ConfirmDialog>

      {/* Dépublier */}
      <ConfirmDialog
        open={geste === 'depublier'}
        onClose={() => setGeste(null)}
        onConfirm={() => basculer(false)}
        pending={publish.isPending}
        tone="danger"
        title={`Dépublier « ${menu.title} » ?`}
        lead="La carte disparaît de votre vitrine : les clients ne la verront plus, et elle sort des semaines où vous l’aviez programmée."
        detail="Rien n’est perdu : elle repasse en brouillon avec ses plats, et vous la republiez quand vous voulez. Les réservations déjà prises ne changent pas."
        confirmLabel="Dépublier la carte"
      />

      {/* Supprimer */}
      <ConfirmDialog
        open={geste === 'supprimer'}
        onClose={() => setGeste(null)}
        onConfirm={() =>
          remove.mutate(menu.id, {
            onSuccess: () => {
              setGeste(null)
              toast.success(`« ${menu.title} » supprimée`)
            },
            onError: (e) =>
              toast.error(
                'La suppression a échoué',
                apiMessage(e),
              ),
          })
        }
        pending={remove.isPending}
        tone="danger"
        title={`Supprimer « ${menu.title} » ?`}
        lead="Seul l’assemblage disparaît. Vos plats, eux, restent dans votre catalogue."
        detail="C’est définitif : il faudra recomposer la carte pour la retrouver."
        confirmLabel="Supprimer la carte"
      />
    </li>
  )
}

/**
 * Un plat vu depuis une carte : assez pour savoir s'il est prêt. Un plat proposé
 * par Lab's Food n'a pas de statut : ni pastille, ni « pas encore Prête ».
 */
export function MenuDishRow({ dish }: { dish: MenuDish | SuggestedMenuDish }) {
  const own = 'status' in dish ? dish : null
  const diets = useDiets()
  return (
    <li className="flex items-center gap-2.5 rounded-xl bg-cream-soft p-2">
      {dish.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={dish.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
      ) : (
        <span
          aria-hidden
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-paper text-ink-soft"
        >
          <ImageIcon className="h-4 w-4" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <span className="truncate text-[13px] font-semibold text-navy">{dish.name}</span>
          {own && (
            <span
              aria-hidden
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_STYLE[own.status].dot}`}
            />
          )}
        </p>
        <p className="truncate text-xs text-ink-soft">
          {[
            countryLabel(dish.country) || null,
            `${dish.portions} portions`,
            dish.allergensNone
              ? 'sans allergène'
              : dish.allergens.length > 0
                ? `${dish.allergens.length} allergène${dish.allergens.length > 1 ? 's' : ''}`
                : 'allergènes non déclarés',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {dish.diets.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-mint-ink">
            {dish.diets.map((d) => refLabel(diets, d)).join(', ')}
          </p>
        )}
      </div>
      {own && !own.readiness?.ready && (
        <span className="shrink-0 text-xs font-semibold text-amber-ink">
          pas encore Prête
        </span>
      )}
    </li>
  )
}
