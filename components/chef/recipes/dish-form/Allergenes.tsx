'use client'

import { Check, Loader2, ShieldCheck } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { focusField } from '@/lib/chef/readiness'
import { refLabel } from '@/lib/api/referentials'
import { apiMessage } from '@/lib/api/messages'
import { isRegulatedAllergen, type IngredientRow } from '@/lib/recipe-fields'
import { useConfirmAllergens, type Dish } from '@/lib/api/chef-catalog'
import { legacyCodes, normalise } from './brouillon'
import { Note, RequiredMark } from './Champs'
import { isConflict, notLinkedLines } from './erreurs-api'

// ── Allergènes calculés, ajoutés, confirmés ─────────────────────────────────

/** Les lignes de la fiche enregistrée qui empêchent un calcul complet des allergènes. */
const blocksAllergens = (dish: Dish) =>
  (dish.readiness?.problems ?? []).filter(
    (p) => p.code === 'INGREDIENT_NOT_LINKED' || p.code === 'INGREDIENT_INCOMPLETE',
  )

/**
 * Les allergènes de la recette enregistrée, chacun avec sa provenance : les
 * ingrédients qui l'apportent, ou « ajouté par vous ». C'est ce que lit un
 * client allergique : un allergène n'est jamais présenté comme absent quand le
 * calcul est incomplet, et un code ancien (hors des quatorze) reste affiché,
 * en lecture seule, jusqu'à ce que Lab's Food le corrige.
 */
export function RecipeAllergens({
  dish,
  options,
  rows,
}: {
  dish: Dish | null
  options: { code: string; label: string }[]
  /** Les lignes à l'écran : « Changer » mène à celle qui apporte l'allergène. */
  rows: IngredientRow[]
}) {
  const sources = dish?.allergenSources ?? {}
  const added = new Set(dish?.addedAllergens ?? [])
  // Tout code de `allergens` s'affiche, et tout code ajouté : rien n'est jamais caché.
  const all = [
    ...new Set([...(dish?.allergens ?? []), ...Object.keys(sources), ...(dish?.addedAllergens ?? [])]),
  ]
  const legacy = new Set(legacyCodes(dish))
  const conditional = new Set(dish?.conditionalAllergens ?? [])
  const blocking = dish ? blocksAllergens(dish) : []
  /* Les allergènes hors des quatorze (« Autre ») : le client les lit aussi, la liste ne les tait pas. */
  const customs = dish?.customAllergens ?? []

  /** « beurre, crème ; ajouté par vous » : d'où vient l'allergène. */
  const provenance = (code: string) => {
    const from = sources[code] ?? []
    const byChef = added.has(code) || from.length === 0
    return [from.join(', '), byChef ? 'ajouté par vous' : ''].filter(Boolean).join(' ; ')
  }

  /* Les lignes qui apportent un allergène, par leur nom : une ligne déjà changée
     à l'écran mais pas enregistrée n'y est plus, il n'y a donc plus rien à changer. */
  const lignes = (code: string) =>
    [...new Set(sources[code] ?? [])].flatMap((nom) => {
      const i = rows.findIndex((row) => normalise(row.name) === normalise(nom))
      return i < 0 ? [] : [{ nom, champ: `ingredient-${i}-name` }]
    })

  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
        Allergènes de la recette
        <InfoPopover label="D’où viennent les allergènes de la recette ?">
          De deux sources, indiquées pour chaque allergène. Les ingrédients de la liste
          commune portent les leurs : un tel allergène ne part qu’avec l’ingrédient qui
          l’apporte. Ceux que vous cochez plus bas s’y ajoutent (« ajouté par vous ») et
          se décochent au même endroit. Un ingrédient facultatif compte aussi : son
          allergène est marqué « si l’ingrédient facultatif est utilisé ». Ceux que vous
          écrivez dans « Autre », hors des quatorze, figurent aussi dans la liste. Un code
          ancien reste affiché jusqu’à ce que Lab’s Food le corrige.
        </InfoPopover>
      </p>
      {/* La règle se lit sans ouvrir l'aide (retour du 03/12 : « on ne peut pas les modifier »). */}
      {Object.keys(sources).length > 0 && (
        <p className="mb-2 text-[13px] leading-relaxed text-ink-mid">
          Ils viennent de vos ingrédients. Pour en retirer un, changez l’ingrédient qui
          l’apporte : choisissez-en un autre, ou créez le vôtre (« Levure chimique sans
          gluten », par exemple). L’allergène part à l’enregistrement.
        </p>
      )}
      {!dish ? (
        <p className="text-[13px] text-ink-soft">Affichés après le premier enregistrement.</p>
      ) : (
        <>
          {all.length > 0 || customs.length > 0 ? (
            <ul className="space-y-1.5">
              {all.map((code) => (
                <li
                  key={code}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800"
                >
                  {legacy.has(code) ? (
                    <span>
                      <span className="font-semibold">code ancien ({code})</span>
                      {' : à faire corriger par Lab’s Food'}
                      {(sources[code] ?? []).length > 0 && ` (apporté par : ${sources[code].join(', ')})`}
                    </span>
                  ) : (
                    <span>
                      <span className="font-semibold">{refLabel(options, code)}</span>
                      {' : '}
                      {provenance(code)}
                    </span>
                  )}
                  {conditional.has(code) && (
                    <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-semibold text-[#8B6200]">
                      si l’ingrédient facultatif est utilisé
                    </span>
                  )}
                  {lignes(code).length > 0 && (
                    <span className="flex w-full flex-wrap gap-2 pt-1">
                      {lignes(code).map(({ nom, champ }) => (
                        <button
                          key={nom}
                          type="button"
                          onClick={() => focusField(champ)}
                          className="btn btn-outline bg-paper px-3 py-1.5 text-xs"
                        >
                          Changer « {nom} »
                        </button>
                      ))}
                    </span>
                  )}
                </li>
              ))}
              {customs.map((c) => (
                <li
                  key={`autre-${c}`}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800"
                >
                  <span>
                    <span className="font-semibold">{c}</span>
                    {' : hors des quatorze, indiqué par vous'}
                  </span>
                </li>
              ))}
            </ul>
          ) : dish.allergensNone && blocking.length === 0 ? (
            <p className="text-[13px] text-ink-mid">
              Aucun des quatorze allergènes dans vos ingrédients.
            </p>
          ) : (
            <p className="text-[13px] text-ink-mid">Aucun des quatorze allergènes pour l’instant.</p>
          )}
          {all.length === 0 && customs.length > 0 && blocking.length === 0 && (
            <p className="mt-1.5 text-xs text-ink-mid">
              Aucun des quatorze allergènes réglementaires dans vos ingrédients.
            </p>
          )}
          {blocking.length > 0 && (
            <div className="mt-2">
              <Note>
                {blocking.length === 1
                  ? 'Un ingrédient n’est pas relié à la liste commune, ou y est incomplet'
                  : `${blocking.length} ingrédients ne sont pas reliés à la liste commune, ou y sont incomplets`}
                {' '}: cette liste n’est pas complète, et un ingrédient non relié n’apporte aucun
                allergène au calcul. Ne la lisez pas comme « sans allergène ».
              </Note>
            </div>
          )}
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            D’après la fiche enregistrée : les lignes modifiées depuis ne comptent pas encore,
            la liste est mise à jour à l’enregistrement.
          </p>
        </>
      )}
    </div>
  )
}

/**
 * Les allergènes que le chef ajoute aux calculés : les quatorze seulement. Un
 * allergène calculé est coché et ne se décoche pas : il vient d'un ingrédient,
 * pas d'un choix. Un code ancien n'est pas ici : le chef ne peut ni le cocher ni
 * le retirer, il s'affiche dans « Allergènes de la recette ».
 */
export function AddedAllergens({
  options,
  dish,
  added,
  onToggle,
}: {
  options: { code: string; label: string }[]
  dish: Dish | null
  added: string[]
  onToggle: (code: string) => void
}) {
  const sources = dish?.allergenSources ?? {}
  const all = options.filter((o) => isRegulatedAllergen(o.code))

  return (
    <fieldset>
      <legend className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
        Ajouter d’autres allergènes
        <InfoPopover label="Quand ajouter un allergène à la main ?">
          Pour une trace ou un ingrédient que la liste commune ne dit pas (une sauce
          achetée, par exemple). Il s’ajoute à ceux des ingrédients et ne les remplace pas.
        </InfoPopover>
      </legend>
      {all.length === 0 ? (
        <p className="text-xs text-ink-soft">Référentiel indisponible pour le moment.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
          {all.map((o) => {
            const computed = sources[o.code] !== undefined
            const reason = `reason-${o.code}`
            return (
              <li key={o.code}>
                <label className="flex items-start gap-2 text-[13px] text-navy">
                  <input
                    type="checkbox"
                    checked={computed || added.includes(o.code)}
                    disabled={computed}
                    onChange={() => onToggle(o.code)}
                    aria-describedby={computed ? reason : undefined}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-red-600"
                  />
                  <span>
                    {o.label}
                    {computed && (
                      <span id={reason} className="block text-xs text-ink-soft">
                        Déjà apporté par : {sources[o.code].join(', ')}. Pour le retirer, changez
                        l’ingrédient.
                      </span>
                    )}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </fieldset>
  )
}

/**
 * La confirmation des allergènes (§4.9), sur la fiche enregistrée : c'est elle
 * qui rend le plat réservable, et ses modifications en attente deviennent alors
 * une version. Elle envoie la version lue avec les allergènes : si la fiche a
 * changé depuis (409), le chef doit recharger et relire avant de confirmer.
 */
export function AllergenCheck({
  dish,
  dirty,
  incompleteRows,
  badLinks,
  locked,
  lockVersion,
  onConfirmed,
  onConflict,
  onNotLinked,
}: {
  dish: Dish
  dirty: boolean
  /**
   * Les lignes commencées mais pas prêtes : elles ne partent pas, donc `dirty` ne
   * les voit pas, et leurs allergènes manquent à la fiche enregistrée.
   */
  incompleteRows: number
  /** Les liens refusés : ils ne partent pas non plus, la fiche diffère de l'écran. */
  badLinks: number
  /** Un conflit est affiché : on ne confirme plus. */
  locked: boolean
  lockVersion: number | undefined
  onConfirmed: (dish: Dish) => void
  onConflict: () => void
  /** Les rangs (lignes enregistrées) d'un `422 INGREDIENT_NOT_LINKED`. */
  onNotLinked: (lines: number[]) => void
}) {
  const confirm = useConfirmAllergens()
  const toast = useToast()
  const unlinked = (dish.readiness?.problems ?? []).filter((p) => p.code === 'INGREDIENT_NOT_LINKED').length
  const incomplete = (dish.readiness?.problems ?? []).filter((p) => p.code === 'INGREDIENT_INCOMPLETE').length
  const stale = lockVersion !== undefined && lockVersion !== dish.lockVersion
  const noLine = (dish.recipe?.ingredients.length ?? 0) === 0
  /* L'API refuse de confirmer un code hors des quatorze (422) : seul Lab's Food le corrige. */
  const legacy = legacyCodes(dish)

  const reason = locked
    ? 'Rechargez d’abord la recette : elle a changé ailleurs.'
    : dirty
      ? 'Enregistrez d’abord vos modifications : la confirmation porte sur la fiche enregistrée.'
      : incompleteRows > 0
        ? incompleteRows === 1
          ? 'Complétez ou retirez d’abord la ligne incomplète : ses allergènes ne sont pas comptés.'
          : `Complétez ou retirez d’abord les ${incompleteRows} lignes incomplètes : leurs allergènes ne sont pas comptés.`
      : badLinks > 0
        ? 'Corrigez ou videz d’abord le lien refusé : il n’est pas enregistré, et la confirmation porte sur la fiche enregistrée.'
      : noLine
        ? 'Ajoutez d’abord au moins un ingrédient.'
        : stale
          ? 'Les allergènes affichés se mettent à jour après votre enregistrement : patientez un instant.'
          : unlinked > 0
            ? `Reliez d’abord ${unlinked === 1 ? 'l’ingrédient non relié' : `les ${unlinked} ingrédients non reliés`} à la liste commune : la confirmation porte sur des allergènes complets.`
            : incomplete > 0
              ? `Complétez d’abord ${incomplete === 1 ? 'l’ingrédient dont les allergènes ne sont pas renseignés' : `les ${incomplete} ingrédients dont les allergènes ne sont pas renseignés`} dans la liste commune.`
              : legacy.length > 0
                ? `La fiche porte ${legacy.length === 1 ? 'un code ancien' : 'des codes anciens'} (${legacy.join(', ')}) : Lab’s Food doit ${legacy.length === 1 ? 'le' : 'les'} corriger avant que vous puissiez confirmer.`
                : null

  return (
    <div className="rounded-xl bg-cream-soft px-3.5 py-3">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
        <ShieldCheck
          className={`h-4 w-4 shrink-0 ${dish.allergensVerifiedAt ? 'text-mint-ink' : 'text-amber-deep'}`}
          aria-hidden
        />
        <span className="font-semibold text-navy">
          {dish.allergensVerifiedAt
            ? `Allergènes confirmés le ${new Date(dish.allergensVerifiedAt).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}`
            : 'Allergènes à confirmer'}
          {!dish.allergensVerifiedAt && <RequiredMark />}
        </span>
        <InfoPopover label="Pourquoi confirmer les allergènes ?">
          Vous confirmez que les allergènes ci-dessus, calculés et ajoutés, correspondent
          à votre recette. Sans confirmation, le plat n’est pas Prête et ne peut pas être
          réservé. Ajouter, retirer ou renommer un ingrédient efface la confirmation ;
          changer une quantité, non.
        </InfoPopover>
      </p>
      {!dish.allergensVerifiedAt && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            id="confirm-allergens"
            type="button"
            onClick={() =>
              confirm.mutate(
                { id: dish.id, lockVersion },
                {
                  onSuccess: (res) => {
                    onConfirmed(res)
                    toast.success('Allergènes confirmés')
                  },
                  onError: (e) => {
                    // Périmée, ou recalculés autrement : le chef recharge et relit.
                    if (isConflict(e)) {
                      onConflict()
                      return
                    }
                    const lines = notLinkedLines(e)
                    if (lines) {
                      onNotLinked(lines)
                      toast.error(
                        'La confirmation a été refusée',
                        'Des ingrédients ne sont pas reliés à la liste commune : ils sont en rouge dans la recette.',
                      )
                      return
                    }
                    toast.error('La confirmation a été refusée', apiMessage(e))
                  },
                },
              )
            }
            disabled={reason !== null || confirm.isPending}
            aria-describedby={reason ? 'confirm-allergens-reason' : undefined}
            className="btn btn-outline text-xs disabled:cursor-not-allowed disabled:opacity-55"
          >
            {confirm.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden />
            )}
            Confirmer les allergènes
          </button>
          {reason && (
            // Focusable (-1) : un lien du panneau « Prête ? » y mène quand le bouton est désactivé.
            <span
              id="confirm-allergens-reason"
              tabIndex={-1}
              className="text-xs leading-relaxed text-ink-soft"
            >
              {reason}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
