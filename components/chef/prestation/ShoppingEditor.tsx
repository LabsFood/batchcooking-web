'use client'

import OptionalBadge from '@/components/shared/OptionalBadge'
import { useState } from 'react'
import { Check, ClipboardCopy, Info, Loader2, Minus, Pencil, Plus, RotateCcw } from 'lucide-react'
import { Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { aisleLabel, displayQuantity } from '@/lib/recipe-fields'
import { useAisles, useUnits } from '@/lib/api/referentials'
import {
  useMissionShoppingList,
  useResetMissionShoppingList,
  useSaveMissionShoppingList,
  useSetDishPortions,
  type MissionShoppingList,
} from '@/lib/api/bookings'
import { personnesLabel } from '@/lib/offres/supplements'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { ApiError } from '@/lib/api/client'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { listeEnTexte } from '@/lib/courses/export'
import { dejaLa, enPartie, quantiteAAcheter, sansReponse } from '@/lib/courses/partage'
import { DejaLa } from '@/components/shared/DejaLa'
import { ShoppingListPdfButton } from '@/components/shared/ShoppingListPdfButton'
import { estComplete, type LigneCourses, LigneOuverte } from './LigneCourses'

/**
 * La liste, telle qu'on la veut.
 *
 * `PUT` envoie **la liste entière** : ce qui diffère des recettes est gardé
 * comme correction et survit aux recalculs, une ligne calculée qu'on retire
 * est barrée. On édite donc une copie locale, et on l'envoie d'un bloc.
 */
export function ShoppingEditor({ missionId }: { missionId: string }) {
  const toast = useToast()
  const query = useMissionShoppingList(missionId)
  const save = useSaveMissionShoppingList()
  const reset = useResetMissionShoppingList()
  const units = useUnits()
  const aisles = useAisles()

  type Row = LigneCourses
  const [brouillon, setBrouillon] = useState<Row[] | null>(null)
  const [aRemettre, setARemettre] = useState(false)
  /** Le rang de la ligne dont les champs sont ouverts (03/12) : les autres se lisent. */
  const [ouverte, setOuverte] = useState<number | null>(null)

  const serveur: Row[] = (query.data?.groups ?? []).flatMap((g) =>
    g.lines.map((l) => ({ ...l, aisle: g.aisle })),
  )
  const lignes = brouillon ?? serveur
  const modifie = brouillon !== null

  const changer = (i: number, patch: Partial<Row>) =>
    setBrouillon(
      lignes.map((l, j) =>
        j === i
          ? {
              ...l,
              ...(('qty' in patch || 'unit' in patch || 'name' in patch) && sansReponse),
              ...patch,
            }
          : l,
      ),
    )

  if (query.isPending) {
    return (
      <SkeletonGroup className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-10 rounded-xl" />
        ))}
      </SkeletonGroup>
    )
  }

  if (query.isLoadingError) {
    return (
      <p className="text-sm leading-relaxed text-ink-mid">
        La liste n’a pas pu être lue. Elle se calcule depuis les recettes de la
        prestation.
      </p>
    )
  }

  const valides = lignes.filter(estComplete)
  const incompletes = lignes.length - valides.length
  const status = query.data?.status ?? 'preparing'
  // Version finale envoyée, ou date limite passée : on lit et on exporte, on ne corrige plus.
  const fige = status === 'final_sent' || status === 'frozen'

  /* Les lignes rangées par rayon, dans l'ordre des rayons du magasin : le même
     format que chez le client. Une ligne garde son rang dans le brouillon. */
  const ordre = aisles.map((a) => a.code)
  const rang = (aisle: string) => (ordre.indexOf(aisle) < 0 ? 99 : ordre.indexOf(aisle))
  const chezLeClient = lignes.filter(dejaLa)
  const nbAchats = lignes.filter((l) => !dejaLa(l) && !l.providedByChef).length
  const parRayon = lignes
    .map((l, i) => ({ l, i }))
    // Ce que le client a déjà est à part, sous la liste.
    .filter(({ l }) => !dejaLa(l))
    .sort((a, b) => rang(a.l.aisle) - rang(b.l.aisle))
  // Copier le texte (pour un SMS, une appli de courses) ou télécharger le PDF (06/12).
  const copier = () => {
    const texte = listeEnTexte(query.data?.groups ?? [], {
      libelles: aisles,
      titre: `Liste de courses${query.data?.persons ? ` · ${personnesLabel(query.data.persons)}` : ''}`,
    })
    navigator.clipboard
      ?.writeText(texte)
      .then(() => toast.success('Liste copiée', 'Collez-la où vous voulez.'))
      .catch(() => toast.error('La liste n’a pas pu être copiée', 'Utilisez plutôt le PDF.'))
  }
  const attente = modifie ? 'Enregistrez d’abord vos corrections' : undefined
  const boutonExport = (
    <span className="flex shrink-0 gap-1.5">
      <button
        type="button"
        onClick={copier}
        disabled={modifie}
        title={attente}
        className="btn btn-outline shrink-0 px-3 py-1.5 text-xs disabled:opacity-55"
      >
        <ClipboardCopy className="h-3.5 w-3.5" aria-hidden /> Copier
      </button>
      <ShoppingListPdfButton
        missionId={missionId}
        disabled={modifie}
        title={attente}
        className="btn btn-outline shrink-0 px-3 py-1.5 text-xs disabled:opacity-55"
      />
    </span>
  )

  if (fige) {
    return (
      <div>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-prose text-[13px] leading-relaxed text-ink-mid">
            {status === 'final_sent'
              ? 'Version finale envoyée : la liste est figée, pour vous et pour le client.'
              : 'Date limite passée : la liste est figée. Achetez ce qu’elle contient.'}
          </p>
          {boutonExport}
        </div>
        <ListeParRayon groups={query.data?.groups ?? []} aisles={aisles} />
      </div>
    )
  }

  return (
    <div>
      {(query.data?.dishes?.length ?? 0) > 0 && (
        <PortionsParPlat
          missionId={missionId}
          dishes={query.data!.dishes!}
          persons={query.data?.persons ?? null}
          disabled={modifie}
        />
      )}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="flex max-w-prose items-center gap-1 text-[13px] leading-relaxed text-ink-mid">
          {chezLeClient.length > 0
            ? `${nbAchats} produit${nbAchats > 1 ? 's' : ''} à acheter · ${chezLeClient.length} déjà chez le client.`
            : `${lignes.length} produit${lignes.length > 1 ? 's' : ''}, d’après vos recettes et les portions de chaque plat.`}
          <InfoPopover label="Comment marche cette liste ?">
            Elle additionne les fiches de courses de vos plats. Vos corrections survivent aux
            recalculs : une ligne retirée reste retirée. « J’apporte » marque un produit que vous
            avez déjà : le client le voit dans « Apporté par votre batch cooker », sans case à
            cocher. Pour en apporter toujours les mêmes, déclarez-les dans vos paramètres. Si la
            liste est déjà envoyée, le client ne voit vos corrections qu’après « Envoyer la mise à
            jour ».
          </InfoPopover>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {query.data?.persons != null && (
            <span className="rounded-full bg-cream-soft px-2.5 py-1 text-xs font-semibold text-ink-mid">
              {personnesLabel(query.data.persons)}
            </span>
          )}
          {boutonExport}
        </div>
      </div>

      {lignes.length === 0 ? (
        <Empty text="Aucune ligne. Les plats de cette prestation n’ont pas de recette renseignée." />
      ) : (
        <ul>
          {parRayon.map(({ l, i }, k) => (
            <li key={i}>
              {(k === 0 || parRayon[k - 1].l.aisle !== l.aisle) && (
                <p
                  className={`pb-1 text-xs font-semibold uppercase tracking-[0.08em] text-amber-ink ${k === 0 ? '' : 'pt-5'}`}
                >
                  {aisleLabel(l.aisle, aisles) ?? 'Rayon à choisir'}
                </p>
              )}
              {ouverte === i ? (
                <LigneOuverte
                  ligne={l}
                  rang={i}
                  units={units}
                  aisles={aisles}
                  onChange={(patch) => changer(i, patch)}
                  onRetirer={() => {
                    setBrouillon(lignes.filter((_, j) => j !== i))
                    setOuverte(null)
                  }}
                  onFermer={() => setOuverte(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 border-b border-[var(--line)] py-1.5">
                  <span className="min-w-0 flex-1 py-1">
                    <span className="block text-sm font-semibold leading-snug text-navy [overflow-wrap:anywhere]">
                      {l.name.trim() || 'Produit sans nom'}
                    </span>
                    {(l.optional ||
                      (l.edited && !modifie) ||
                      !estComplete(l) ||
                      enPartie(l) ||
                      (l.fromDishes?.length ?? 0) > 0) && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
                        {!estComplete(l) && (
                          <span className="font-semibold text-amber-ink">À compléter</span>
                        )}
                        {l.optional && <OptionalBadge />}
                        {l.edited && !modifie && (
                          <span className="font-semibold text-amber-ink">Corrigé</span>
                        )}
                        {(l.fromDishes?.length ?? 0) > 0 && <span>{l.fromDishes!.join(' · ')}</span>}
                        {enPartie(l) && (
                          <span className="font-semibold text-mint-ink">
                            Il en a {displayQuantity(l.haveQty ?? 0, l.unit)} sur{' '}
                            {displayQuantity(l.qty, l.unit)}
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums text-ink-mid">
                    {Number.isFinite(l.qty) ? displayQuantity(quantiteAAcheter(l), l.unit) : '—'}
                  </span>
                  <label className="flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-mid max-sm:order-last max-sm:w-full">
                    <input
                      type="checkbox"
                      checked={!!l.providedByChef}
                      onChange={(e) => changer(i, { providedByChef: e.target.checked })}
                      aria-label={`J’apporte ${l.name || 'cette ligne'}`}
                      className="h-4 w-4 accent-navy"
                    />
                    J’apporte
                  </label>
                  <button
                    type="button"
                    onClick={() => setOuverte(i)}
                    aria-label={`Modifier ${l.name || 'cette ligne'}`}
                    className="hit flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-cream-soft hover:text-navy"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <DejaLa
        titre="Déjà chez le client, à ne pas acheter"
        aide="Pourquoi ces produits sont-ils à part ?"
        lignes={chezLeClient}
      >
        Le client a indiqué avoir ces produits en quantité suffisante : ne les achetez pas. S’il
        change d’avis avant la version finale, ils reviennent dans la liste.
      </DejaLa>

      <button
        type="button"
        onClick={() => {
          setBrouillon([...lignes, { name: '', qty: 1, unit: 'g', aisle: aisles[0]?.code ?? '' }])
          setOuverte(lignes.length)
        }}
        className="btn btn-outline mt-4 text-xs"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter un produit
      </button>

      {incompletes > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-soft/60 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#8B6200]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {incompletes === 1
            ? 'Une ligne est incomplète : elle ne sera pas envoyée. Il faut un nom, une quantité, une unité et un rayon.'
            : `${incompletes} lignes sont incomplètes : elles ne seront pas envoyées.`}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[rgba(31,42,55,0.08)] pt-4">
        <button
          type="button"
          disabled={!modifie || save.isPending || valides.length === 0}
          onClick={() =>
            save.mutate(
              { id: missionId, lines: valides as Required<Row>[] },
              {
                onSuccess: () => {
                  setBrouillon(null)
                  setOuverte(null)
                  toast.success('Liste de courses enregistrée')
                },
                onError: (e) =>
                  toast.error(
                    'La liste n’a pas été enregistrée',
                    apiMessage(e),
                  ),
              },
            )
          }
          className="btn btn-primary text-xs disabled:opacity-55"
        >
          {save.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden />
          )}
          Enregistrer mes corrections
        </button>

        {modifie && (
          <button
            type="button"
            onClick={() => {
              setBrouillon(null)
              setOuverte(null)
            }}
            className="btn btn-outline text-xs"
          >
            Annuler mes changements
          </button>
        )}

        <button
          type="button"
          onClick={() => setARemettre(true)}
          disabled={reset.isPending}
          className="btn ml-auto text-xs text-ink-mid hover:text-navy"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Revenir à la liste calculée
        </button>
      </div>

      <ConfirmDialog
        open={aRemettre}
        onClose={() => setARemettre(false)}
        onConfirm={() =>
          reset.mutate(missionId, {
            onSuccess: () => {
              setARemettre(false)
              setBrouillon(null)
              setOuverte(null)
              toast.success('Liste remise à son calcul')
            },
            onError: () => toast.error('La remise à zéro a échoué'),
          })
        }
        pending={reset.isPending}
        tone="danger"
        title="Abandonner vos corrections ?"
        lead="La liste redevient celle que vos recettes donnent, pour les portions de chaque plat."
        detail="Toutes vos corrections sont perdues : les lignes ajoutées, les quantités changées et celles que vous aviez retirées."
        confirmLabel="Revenir à la liste calculée"
      />
    </div>
  )
}

/**
 * La liste rangée par rayon, en lecture : le même format que chez le client, avec
 * ce qu'il a déjà barré et les plats qui demandent chaque ligne.
 */
function ListeParRayon({
  groups,
  aisles,
}: {
  groups: MissionShoppingList['groups']
  aisles: { code: string; label: string }[]
}) {
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g.aisle}>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-ink">
            {aisleLabel(g.aisle, aisles)}
          </p>
          <ul className="divide-y divide-[rgba(31,42,55,0.06)]">
            {g.lines.map((l) => {
              const barree = l.alreadyHave || l.providedByChef
              return (
                <li
                  key={`${l.name}|${l.unit}`}
                  className="flex items-baseline justify-between gap-3 py-2 text-[13px]"
                >
                  <span className={barree ? 'text-ink-soft line-through' : 'font-semibold text-navy'}>
                    {l.name}
                    <span className="block text-[11px] font-normal text-ink-soft no-underline">
                      {[
                        ...(l.fromDishes ?? []),
                        l.alreadyHave ? 'le client l’a déjà' : null,
                        l.providedByChef ? 'vous l’apportez' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 tabular-nums ${barree ? 'text-ink-soft line-through' : 'text-ink-mid'}`}
                  >
                    {displayQuantity(l.haveQty ? (l.toBuyQty ?? l.qty) : l.qty, l.unit)}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/**
 * Portions par plat (MajorD, 01/12) : chaque plat est cuisiné pour les personnes
 * réservées (1 personne = 1 portion). Le batch cooker peut en ajuster un, un gâteau
 * entier de 7 parts pour 5 personnes ; la liste suit au prorata, le prix du client
 * ne bouge pas.
 */
function PortionsParPlat({
  missionId,
  dishes,
  persons,
  disabled,
}: {
  missionId: string
  dishes: NonNullable<MissionShoppingList['dishes']>
  persons: number | null
  disabled: boolean
}) {
  const toast = useToast()
  const regler = useSetDishPortions()
  const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  const changer = (mealId: string, portions: number) =>
    regler.mutate(
      { id: missionId, mealId, portions },
      {
        onError: (e) =>
          toast.error(
            'Les portions n’ont pas été changées',
            reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
          ),
      },
    )

  return (
    <section className="mb-5 rounded-2xl border border-[rgba(31,42,55,0.08)] bg-white p-4">
      <p className="flex items-center gap-1 font-display text-[15px] font-bold text-navy">
        Portions par plat
        <InfoPopover label="Comment ajuster les portions d’un plat ?">
          Le client réserve pour des personnes : chaque plat est cuisiné pour autant de
          portions (1 personne = 1 portion). Vous pouvez en ajuster un, par exemple
          garder un gâteau entier de 7 parts pour 5 personnes. La liste de courses se
          recalcule au prorata, vos corrections gardées. Le prix du client ne change
          pas, et il ne voit que des personnes.
        </InfoPopover>
      </p>
      {disabled && (
        <p className="mt-1 text-[12px] text-ink-soft">
          Enregistrez ou annulez vos corrections avant d’ajuster les portions.
        </p>
      )}
      <ul className="mt-2 divide-y divide-[rgba(31,42,55,0.06)]">
        {dishes.map((d) => {
          const ajuste = persons != null && d.portions !== persons
          return (
            <li key={d.mealId} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-navy">{d.name}</span>
                <span className="block text-[11px] text-ink-soft">
                  Recette pour {nombre(d.recipePortions)} portion{d.recipePortions > 1 ? 's' : ''} ·
                  quantités × {nombre(d.portions / (d.recipePortions || 1))}
                  {ajuste && (
                    <span className="ml-1.5 rounded-full bg-amber-soft px-2 py-0.5 font-semibold text-amber-ink">
                      ajusté
                    </span>
                  )}
                </span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(31,42,55,0.16)] px-1.5 py-1">
                <button
                  type="button"
                  disabled={disabled || regler.isPending || d.portions <= 1}
                  onClick={() => changer(d.mealId, d.portions - 1)}
                  aria-label={`Une portion de moins, ${d.name}`}
                  className="hit flex h-7 w-7 items-center justify-center rounded-full text-navy disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="min-w-20 text-center text-[13px] font-semibold tabular-nums text-navy">
                  {nombre(d.portions)} portion{d.portions > 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  disabled={disabled || regler.isPending || d.portions >= 100}
                  onClick={() => changer(d.mealId, d.portions + 1)}
                  aria-label={`Une portion de plus, ${d.name}`}
                  className="hit flex h-7 w-7 items-center justify-center rounded-full text-navy disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
