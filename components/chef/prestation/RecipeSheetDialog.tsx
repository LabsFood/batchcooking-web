'use client'

import { useState } from 'react'
import { History } from 'lucide-react'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import DocDialog from '@/components/chef/documents/DocDialog'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import {
  aisleLabel,
  displayQuantity,
  REHEAT_MODES,
  reheatingLine,
  storageLine,
} from '@/lib/recipe-fields'
import {
  refLabel,
  useAllergens,
  useDiets,
  useReheatModes,
  useStepTypes,
} from '@/lib/api/referentials'
import { countryLabel } from '@/lib/chef/countries'
import {
  DISH_NOTES_OPEN,
  useSaveDishNotes,
  useMissionRecipeSheet,
  useRepinMissionRecipes,
  type BookingStatus,
} from '@/lib/api/bookings'
import { apiMessage } from '@/lib/api/messages'
import { InfoPopover } from '@/components/shared/InfoPopover'

// ── Fiche recette ───────────────────────────────────────────────────────────

export function RecipeSheetDialog({
  missionId,
  status,
  dish,
  reference,
  onClose,
}: {
  missionId: string
  status: BookingStatus
  dish: { dishId: string; nom: string } | null
  reference: string | null
  onClose: () => void
}) {
  const toast = useToast()
  const query = useMissionRecipeSheet(missionId, dish?.dishId)
  const repin = useRepinMissionRecipes()
  const diets = useDiets()
  const allergens = useAllergens()
  const stepTypes = useStepTypes()
  const reheatModes = useReheatModes(REHEAT_MODES)
  const [aBasculer, setABasculer] = useState(false)

  const f = query.data

  return (
    <>
      <DocDialog
        open={dish !== null}
        onOpenChange={(v) => !v && onClose()}
        title={dish ? `Fiche — ${dish.nom}` : 'Fiche recette'}
        description={
          f
            ? `${f.portions.toLocaleString('fr-FR')} portions${reference ? ` · prestation n° ${reference}` : ''}`
            : undefined
        }
      >
        <div className="p-5 sm:p-6">
          {query.isPending ? (
            <SkeletonGroup className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 rounded-xl" />
              ))}
            </SkeletonGroup>
          ) : query.isLoadingError || !f ? (
            <p className="text-sm leading-relaxed text-ink-mid">
              Cette fiche n’a pas pu être lue. Elle n’existe que pour un plat de
              la prestation dont la recette est renseignée.
            </p>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-xl font-bold text-navy">{f.dish.name}</h3>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {[countryLabel(f.dish.country), `${f.portions.toLocaleString('fr-FR')} portions`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              {f.version.newerAvailable && (
                <div className="rounded-2xl border border-amber/40 bg-amber-soft/50 p-4">
                  <p className="flex items-start gap-2 text-[13px] font-semibold text-[#8B6200]">
                    <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    Cette prestation cuisine la version {f.version.pinned} de votre
                    recette ; vous en êtes à la version {f.version.current}.
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-ink-mid">
                    C’est voulu : une prestation ne change pas sous les pieds du
                    client qui l’a réservée. Vous pouvez la basculer sur votre
                    version actuelle, tant qu’elle n’a pas commencé.
                  </p>
                  <button
                    onClick={() => setABasculer(true)}
                    disabled={repin.isPending}
                    className="btn btn-outline mt-3 text-xs"
                  >
                    Basculer sur ma recette actuelle
                  </button>
                </div>
              )}

              {(f.dish.diets.length > 0 || f.dish.customDiets.length > 0) && (
                <Section titre="Régimes">
                  <div className="flex flex-wrap gap-1.5">
                    {f.dish.diets.map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-mint/50 px-2.5 py-1 text-[12px] text-mint-ink"
                      >
                        {refLabel(diets, d)}
                      </span>
                    ))}
                    {f.dish.customDiets.map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-mint/40 px-2.5 py-1 text-xs text-mint-ink"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              <Section titre="Allergènes">
                {f.dish.allergensNone ? (
                  <p className="text-[13px] text-mint-ink">
                    Aucun des 14 allergènes réglementés.
                  </p>
                ) : f.dish.allergens.length === 0 && f.dish.customAllergens.length === 0 ? (
                  <p className="text-[13px] text-amber-ink">Non renseignés sur ce plat.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {f.dish.allergens.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-red-50 px-2.5 py-1 text-[12px] text-red-700"
                      >
                        {refLabel(allergens, a)}
                      </span>
                    ))}
                    {f.dish.customAllergens.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                )}
              </Section>

              <Section titre={`Ingrédients pour ${f.portions.toLocaleString('fr-FR')} portions`}>
                {f.recipe.ingredients.length === 0 ? (
                  <p className="text-[13px] text-ink-soft">Aucun ingrédient.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {f.recipe.ingredients.map((ing, i) => (
                      <li
                        key={`${ing.name}-${i}`}
                        className="flex items-baseline justify-between gap-3 text-[13px]"
                      >
                        <span className="text-navy">{ing.name}</span>
                        <span className="shrink-0 tabular-nums text-ink-mid">
                          {displayQuantity(ing.qty, ing.unit)}
                          {ing.aisle && (
                            <span className="ml-2 text-ink-soft">{aisleLabel(ing.aisle)}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section titre="Préparation">
                {f.recipe.steps.length === 0 ? (
                  <p className="text-[13px] text-ink-soft">Aucune étape écrite.</p>
                ) : (
                  <ol className="space-y-2">
                    {f.recipe.steps.map((s, i) => (
                      <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed">
                        <span
                          aria-hidden
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-cream-deep text-xs font-semibold tabular-nums text-navy"
                        >
                          {i + 1}
                        </span>
                        <span className="text-ink-mid">
                          {(s.type || s.durationMinutes) && (
                            <span className="mr-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                              {[
                                s.type ? refLabel(stepTypes, s.type) : null,
                                s.durationMinutes ? `${s.durationMinutes} min` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          )}
                          {s.text}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </Section>

              {(reheatingLine(f.recipe.reheating, reheatModes) ||
                storageLine(f.recipe.storage)) && (
                  <Section titre="Après la session">
                    <ul className="space-y-1 text-[13px] text-ink-mid">
                      {reheatingLine(f.recipe.reheating, reheatModes) && (
                        <li>Réchauffage · {reheatingLine(f.recipe.reheating, reheatModes)}</li>
                      )}
                      {storageLine(f.recipe.storage) && (
                        <li>Conservation · {storageLine(f.recipe.storage)}</li>
                      )}
                    </ul>
                    {f.recipe.reheating?.note && (
                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                        {f.recipe.reheating.note}
                      </p>
                    )}
                  </Section>
                )}

              {dish && (
                <DishNotesForm
                  // Repart des notes enregistrées quand elles changent.
                  key={`${dish.dishId}:${f.notes?.reheating ?? ''}:${f.notes?.storage ?? ''}`}
                  missionId={missionId}
                  dishId={dish.dishId}
                  status={status}
                  saved={f.notes}
                />
              )}
            </div>
          )}
        </div>
      </DocDialog>

      <ConfirmDialog
        open={aBasculer}
        onClose={() => setABasculer(false)}
        onConfirm={() =>
          repin.mutate(missionId, {
            onSuccess: () => {
              setABasculer(false)
              toast.success(
                'Prestation basculée sur vos recettes actuelles',
                'La liste de courses a été recalculée ; vos corrections sont gardées.',
              )
            },
            onError: (e) =>
              toast.error(
                'La bascule a été refusée',
                apiMessage(e),
              ),
          })
        }
        pending={repin.isPending}
        title="Basculer sur vos recettes actuelles ?"
        lead="Toutes les fiches de cette prestation passeront à la version actuelle de vos recettes, et la liste de courses sera recalculée."
        detail="Vos corrections de liste sont gardées. Le geste est enregistré, et devient impossible une fois la prestation commencée."
        confirmLabel="Basculer"
      />
    </>
  )
}

// ── Notes du plat, pour cette prestation ───────────────────────────────────

const NOTE_MAX = 500

/**
 * Ce que le batch cooker écrit de ce plat tel qu'il l'a cuisiné chez ce
 * client : réchauffage et conservation. Rattaché à la prestation, pas à la
 * recette (retours de test du 09/11) : les consignes de la recette, plus
 * haut, ne bougent pas. Le client les lit dans « Réchauffage & conservation »
 * une fois la prestation terminée.
 */
function DishNotesForm({
  missionId,
  dishId,
  status,
  saved,
}: {
  missionId: string
  dishId: string
  status: BookingStatus
  saved?: { reheating: string | null; storage: string | null }
}) {
  const toast = useToast()
  const save = useSaveDishNotes()
  const [reheating, setReheating] = useState(saved?.reheating ?? '')
  const [storage, setStorage] = useState(saved?.storage ?? '')
  const ouvert = DISH_NOTES_OPEN.includes(status)
  const modifie =
    reheating.trim() !== (saved?.reheating ?? '') || storage.trim() !== (saved?.storage ?? '')

  const champ =
    'w-full rounded-xl border border-[rgba(31,42,55,0.12)] bg-paper px-3 py-2 text-[13px] text-ink outline-none placeholder:text-ink-soft/80 focus-visible:border-[rgba(31,42,55,0.35)] disabled:bg-cream-soft disabled:text-ink-soft'

  return (
    <div className="rounded-2xl border border-[rgba(31,42,55,0.08)] p-4">
      <p className="flex flex-wrap items-center gap-1 text-[13px] font-semibold text-navy">
        Vos notes pour ce client
        <InfoPopover label="À quoi servent ces notes ?">
          Elles disent comment réchauffer et garder ce plat tel que vous l’avez cuisiné
          pour cette prestation — une cuisson plus courte, un contenant différent. Elles
          s’ajoutent aux consignes de la recette sans les remplacer, et ne valent que pour
          cette prestation. Le client les lit une fois la prestation terminée.
        </InfoPopover>
      </p>
      {!ouvert && (
        <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
          Vous pourrez les écrire dès que vous passez « En cuisine ».
        </p>
      )}
      <form
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            { missionId, dishId, notes: { reheatingNote: reheating, storageNote: storage } },
            {
              onSuccess: () => toast.success('Notes enregistrées', 'Le client les verra sur sa fiche.'),
              onError: (err) => toast.error('Notes non enregistrées', apiMessage(err)),
            },
          )
        }}
      >
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-ink-mid">Réchauffage</span>
          <textarea
            value={reheating}
            onChange={(e) => setReheating(e.target.value)}
            maxLength={NOTE_MAX}
            rows={2}
            disabled={!ouvert}
            placeholder="Ex. Four à 160 °C, 15 min, couvercle retiré."
            className={champ}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-ink-mid">Conservation</span>
          <textarea
            value={storage}
            onChange={(e) => setStorage(e.target.value)}
            maxLength={NOTE_MAX}
            rows={2}
            disabled={!ouvert}
            placeholder="Ex. Réfrigérateur, 3 jours ; se congèle bien."
            className={champ}
          />
        </label>
        {ouvert && (
          <button
            type="submit"
            disabled={!modifie || save.isPending}
            className="btn btn-outline text-xs disabled:opacity-50"
          >
            {save.isPending ? 'Enregistrement…' : 'Enregistrer les notes'}
          </button>
        )}
      </form>
    </div>
  )
}

// ── Petits blocs ────────────────────────────────────────────────────────────

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
        {titre}
      </p>
      {children}
    </div>
  )
}
