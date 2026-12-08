'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Trash2,
} from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { countryLabel } from '@/lib/chef/countries'
import { phraseManque } from '@/lib/chef/plats-filtre'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { refLabel, useAllergens, useDiets } from '@/lib/api/referentials'
import {
  DISH_STATUS_LABEL,
  DIFFICULTY_LABEL,
  checkPhoto,
  publishBlockers,
  useDeleteDish,
  useDuplicateDish,
  useDishPhoto,
  usePublishDish,
  type Dish,
} from '@/lib/api/chef-catalog'
import { ApiError } from '@/lib/api/client'
import { apiMessage } from '@/lib/api/messages'
import { STATUS_STYLE } from './constantes'

/* Les gestes d'un plat, les mêmes en carte et en ligne : mêmes messages, même
   confirmation avant de supprimer. */
function useDishGestures(dish: Dish, onRefus: (dish: Dish, raison: 'lie' | 'echec') => void) {
  const toast = useToast()
  const router = useRouter()
  const publication = usePublishDish()
  const remove = useDeleteDish()
  const copie = useDuplicateDish()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const publish = () =>
    publication.mutate(
      { id: dish.id, publish: true },
      {
        onSuccess: () => toast.success(`« ${dish.name} » est publié`),
        onError: (e) => toast.error('La publication a été refusée', apiMessage(e)),
      },
    )

  const unpublish = () =>
    publication.mutate(
      { id: dish.id, publish: false },
      {
        onSuccess: () =>
          toast.info(`« ${dish.name} » n’est plus visible`, 'Il reste dans vos plats, en brouillon.', {
            label: 'Annuler',
            onClick: () =>
              publication.mutate(
                { id: dish.id, publish: true },
                {
                  onSuccess: () =>
                    toast.success('C’est annulé', `« ${dish.name} » est de nouveau publié.`),
                  onError: (e) => toast.error('L’annulation a échoué', apiMessage(e)),
                },
              ),
          }),
        onError: () => toast.error('La dépublication a échoué'),
      },
    )

  const duplicate = () =>
    copie.mutate(dish.id, {
      onSuccess: (copy) => {
        toast.success(`« ${copy.name} » créé en brouillon`)
        router.push(`/espace-chef/recettes/${copy.id}`)
      },
      onError: (e) => toast.error('La copie a échoué', apiMessage(e)),
    })

  const deleteDialog = (
    <ConfirmDialog
      open={confirmDelete}
      onClose={() => setConfirmDelete(false)}
      onConfirm={() =>
        remove.mutate(dish.id, {
          onSuccess: () => {
            setConfirmDelete(false)
            toast.success(`« ${dish.name} » supprimé`)
          },
          // Refusé parce qu'il sert à une prestation ou une offre : le bilan
          // au-dessus de la liste propose de l'archiver.
          onError: (e) => {
            setConfirmDelete(false)
            if (e instanceof ApiError && e.status === 409) onRefus(dish, 'lie')
            else toast.error('La suppression a échoué', apiMessage(e))
          },
        })
      }
      pending={remove.isPending}
      tone="danger"
      title={`Supprimer « ${dish.name} » ?`}
      lead="Le plat, sa recette et sa photo disparaissent. C’est définitif."
      detail="S’il fait partie d’une de vos cartes, il en sort aussi. Un plat déjà réservé par un client, ou proposé dans une offre sur-mesure, ne peut pas être supprimé : vous pourrez l’archiver."
      confirmLabel="Supprimer le plat"
    />
  )

  return {
    blockers: publishBlockers(dish),
    busy: publication.isPending || remove.isPending,
    publishing: publication.isPending,
    duplicating: copie.isPending,
    publish,
    unpublish,
    duplicate,
    askDelete: () => setConfirmDelete(true),
    deleteDialog,
  }
}

/** « Prête » ou non, et les allergènes à confirmer : la même lecture en carte et en ligne. */
function ReadinessPills({ dish }: { dish: Dish }) {
  return (
    <>
      {dish.readiness?.ready ? (
        <span className="rounded-full bg-mint/60 px-2 py-0.5 text-xs font-semibold text-mint-ink">
          Prête · version {dish.recipeVersion}
        </span>
      ) : (
        <span className="rounded-full bg-cream-soft px-2 py-0.5 text-xs font-semibold text-ink-mid">
          Pas encore Prête
        </span>
      )}
      {dish.readiness?.problems.some((p) => p.code === 'ALLERGENS_UNVERIFIED') && (
        <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-semibold text-[#8B6200]">
          Allergènes à confirmer
        </span>
      )}
      <InfoPopover label="Que veut dire « Prête » ?">
        Une fiche est Prête quand tout ce qui sert à cuisiner et à faire les courses
        est rempli, et ses allergènes confirmés. Un plat publié dont un ingrédient a
        changé reste en ligne, mais ne peut plus être réservé avant la confirmation
        de ses allergènes.
      </InfoPopover>
    </>
  )
}

/** Ce que la liste passe à chaque plat pour la sélection multiple (02/12). */
type Selection = {
  choisi: boolean
  onChoisir: () => void
  onRefus: (dish: Dish, raison: 'lie' | 'echec') => void
}

export function DishCard({
  dish,
  variantOfName,
  choisi,
  onChoisir,
  onRefus,
}: { dish: Dish; variantOfName: string | null } & Selection) {
  const toast = useToast()
  const photo = useDishPhoto()
  const diets = useDiets()
  const allergens = useAllergens()
  const gestes = useDishGestures(dish, onRefus)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const blockers = gestes.blockers
  const manque = phraseManque(dish, blockers)
  const style = STATUS_STYLE[dish.status]
  const busy = gestes.busy || photo.isPending

  function pickPhoto(file: File | null) {
    setPhotoError(null)
    if (!file) return
    const problem = checkPhoto(file)
    if (problem) {
      setPhotoError(problem)
      return
    }
    photo.mutate(
      { id: dish.id, file },
      {
        onSuccess: () => toast.success('Photo mise à jour'),
        onError: () =>
          toast.error('La photo n’a pas été envoyée', 'Rien n’a changé — réessayez.'),
      },
    )
  }

  return (
    <li
      className={`relative overflow-hidden rounded-2xl bg-paper ${
        choisi ? 'shadow-[0_0_0_2px_var(--navy)]' : ''
      }`}
    >
      {/* Posée sur le coin de la photo, hors du clic « changer la photo ». */}
      <span className="absolute left-2.5 top-2.5 z-10 flex rounded-lg bg-white/90 p-1.5">
        <input
          type="checkbox"
          checked={choisi}
          onChange={onChoisir}
          aria-label={`Sélectionner ${dish.name}`}
          className="case-plat"
        />
      </span>
      <div className="flex gap-4 p-4">
        <label
          htmlFor={`photo-${dish.id}`}
          className="group relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-cream-soft"
        >
          {dish.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dish.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-ink-soft" aria-hidden />
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-navy/70 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
            {photo.isPending ? '…' : dish.imageUrl ? 'Changer' : 'Ajouter'}
          </span>
          <input
            id={`photo-${dish.id}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => pickPhoto(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display text-base font-bold leading-tight text-navy">
              {dish.name}
            </span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.text}`}>
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
              {DISH_STATUS_LABEL[dish.status]}
            </span>
          </p>

          <p className="mt-1 flex flex-wrap items-center gap-1.5">
            <ReadinessPills dish={dish} />
          </p>

          {dish.variantOfId && (
            <p className="mt-0.5 text-xs text-ink-soft">
              {variantOfName ? `Variante de « ${variantOfName} »` : 'Variante d’un autre plat'}
            </p>
          )}

          <p className="mt-0.5 text-xs text-ink-soft">
            {[
              countryLabel(dish.country) || null,
              `${dish.portions} portions`,
              dish.cookMinutes
                ? `${dish.prepMinutes} + ${dish.cookMinutes} min`
                : `${dish.prepMinutes} min`,
              dish.difficulty ? DIFFICULTY_LABEL[dish.difficulty] : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>

          {dish.description && (
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-mid">
              {dish.description}
            </p>
          )}

          <div className="mt-2 flex flex-wrap gap-1.5">
            {dish.diets.map((d) => (
              <span key={d} className="rounded-full bg-mint/50 px-2 py-0.5 text-xs text-mint-ink">
                {refLabel(diets, d)}
              </span>
            ))}
            {dish.customDiets.map((d) => (
              <span
                key={d}
                className="rounded-full bg-mint/40 px-2 py-0.5 text-xs text-mint-ink"
              >
                {d}
              </span>
            ))}
            {dish.allergensNone ? (
              <span className="rounded-full bg-cream-soft px-2 py-0.5 text-xs text-navy">
                Sans allergène
              </span>
            ) : (
              dish.allergens.slice(0, 3).map((a) => (
                <span key={a} className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">
                  {refLabel(allergens, a)}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {photoError && (
        <p role="alert" className="px-4 pb-2 text-[13px] text-red-700">
          {photoError}
        </p>
      )}
      {photo.isError && (
        <p role="alert" className="px-4 pb-2 text-[13px] text-red-700">
          L’image n’a pas pu être envoyée. Rien n’a changé — réessayez.
        </p>
      )}

      {/* Ce qui manque pour publier, dit avant d'être refusé (§4.11), et pour un
          plat publié « À compléter », ce qu'il faut reprendre. */}
      {manque && (
        <p className="flex items-start gap-2 bg-cream-soft px-4 py-2.5 text-[13px] leading-relaxed text-ink-mid">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-ink" aria-hidden />
          {manque}
        </p>
      )}

      <footer className="flex flex-wrap items-center gap-2 border-t border-[rgba(31,42,55,0.07)] px-4 py-3">
        <Link href={`/espace-chef/recettes/${dish.id}`} className="btn btn-outline text-xs">
          Modifier
        </Link>
        <span className="inline-flex items-center gap-0.5">
          <button
            onClick={gestes.duplicate}
            disabled={busy || gestes.duplicating}
            className="btn btn-outline text-xs"
          >
            {gestes.duplicating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            Dupliquer
          </button>
          <InfoPopover label="Que fait « Dupliquer » ?">
            Une copie en brouillon, « (copie) », pour écrire une variante. Elle n’est
            jamais publiée d’office ; ses allergènes sont à confirmer à nouveau et sa
            photo est une copie indépendante.
          </InfoPopover>
        </span>

        {dish.status === 'published' ? (
          <button onClick={gestes.unpublish} disabled={busy} className="btn btn-outline text-xs">
            {gestes.publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Dépublier
          </button>
        ) : (
          <button
            onClick={gestes.publish}
            disabled={busy || blockers.length > 0}
            className="btn btn-primary text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            {gestes.publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Publier
          </button>
        )}

        <button
          onClick={gestes.askDelete}
          aria-label={`Supprimer ${dish.name}`}
          className="ml-auto text-ink-soft hover:text-red-700"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </footer>

      {gestes.deleteDialog}
    </li>
  )
}

/* Une ligne de la vue Liste (retour de recette du 26/11) : de quoi reconnaître
   le plat et agir dessus. La photo se change en vue Cartes ou dans la fiche. */
export function DishRow({ dish, choisi, onChoisir, onRefus }: { dish: Dish } & Selection) {
  const gestes = useDishGestures(dish, onRefus)
  const manque = phraseManque(dish, gestes.blockers)
  const style = STATUS_STYLE[dish.status]

  return (
    <li
      className={`row-link flex-wrap ${
        choisi ? 'bg-cream-soft/70 shadow-[inset_3px_0_0_var(--navy)]' : ''
      }`}
    >
      <input
        type="checkbox"
        checked={choisi}
        onChange={onChoisir}
        aria-label={`Sélectionner ${dish.name}`}
        className="case-plat"
      />
      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-cream-soft">
        {dish.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dish.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImageIcon className="h-4 w-4 text-ink-soft" aria-hidden />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link
            href={`/espace-chef/recettes/${dish.id}`}
            className="font-display text-base font-bold leading-tight text-navy hover:text-amber-ink"
          >
            {dish.name}
          </Link>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.text}`}>
            <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
            {DISH_STATUS_LABEL[dish.status]}
          </span>
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5">
          <ReadinessPills dish={dish} />
        </p>
        {/* En entier, jamais coupée : c'est ce que le batch cooker doit reprendre. */}
        {manque && (
          <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
            <span>{manque}</span>
          </p>
        )}
      </div>

      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
        <Link href={`/espace-chef/recettes/${dish.id}`} className="btn btn-outline text-xs">
          Modifier
        </Link>
        {/* Un seul bouton plein par vue (« Nouveau plat ») : ici, Publier a un contour. */}
        {dish.status === 'published' ? (
          <button onClick={gestes.unpublish} disabled={gestes.busy} className="btn btn-outline text-xs">
            {gestes.publishing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Dépublier
          </button>
        ) : (
          <button
            onClick={gestes.publish}
            disabled={gestes.busy || gestes.blockers.length > 0}
            className="btn btn-outline text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            {gestes.publishing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Check className="h-4 w-4" aria-hidden />
            )}
            Publier
          </button>
        )}
        {/* Non modal : la confirmation de suppression (un Dialog Radix) s'ouvre
            depuis ce menu sans laisser la page bloquée derrière. Pendant une copie,
            le menu fermé montre qu'elle est en cours. */}
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={
                gestes.duplicating
                  ? `Copie de ${dish.name} en cours`
                  : `Plus d’actions pour ${dish.name}`
              }
              aria-busy={gestes.duplicating}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--r-control)] text-ink-mid hover:bg-cream-deep hover:text-navy"
            >
              {gestes.duplicating ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
              ) : (
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              )}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-[11rem] rounded-xl border border-[rgba(31,42,55,0.1)] bg-paper p-1.5 shadow-[0_20px_50px_-20px_rgba(31,42,55,0.35)]"
            >
              <DropdownMenu.Item
                disabled={gestes.busy || gestes.duplicating}
                onSelect={gestes.duplicate}
                className="flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-navy outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-cream-soft data-[disabled]:opacity-50"
              >
                <Copy className="h-4 w-4" aria-hidden /> Dupliquer
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={gestes.askDelete}
                className="flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-red-700 outline-none data-[highlighted]:bg-red-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {gestes.deleteDialog}
    </li>
  )
}
