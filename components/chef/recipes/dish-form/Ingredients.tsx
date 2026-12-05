'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { AlertTriangle, Plus, Trash2 } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { refLabel, useAisles, useAllergens, useUnits } from '@/lib/api/referentials'
import IngredientCreateDialog, { type LinkedIngredient } from '../IngredientCreateDialog'
import {
  INGREDIENT_MAX,
  QTY_MAX,
  TO_TASTE,
  REGULATED_ALLERGENS,
  ingredientReady,
  ingredientStarted,
  aisleLabel,
  lineComplete,
  newIngredientRow,
  qtyValid,
  type IngredientRow,
} from '@/lib/recipe-fields'
import { useIngredientSearch } from '@/lib/api/chef-catalog'
import { invalidProps, ProblemText, RequiredMark } from './Champs'

// ── Ingrédients et étapes ───────────────────────────────────────────────────

export function IngredientRows({
  value,
  onEdit,
  duplicates,
  unlinked,
  problems,
}: {
  value: IngredientRow[]
  /** Applique une modification à la liste du moment (jamais à une copie ancienne). */
  onEdit: (fn: (rows: IngredientRow[]) => IngredientRow[]) => void
  /** Les groupes de lignes (indices affichés) qui disent la même chose. */
  duplicates: number[][]
  /** Les lignes (indices affichés) que la confirmation des allergènes a refusées : non reliées. */
  unlinked: number[]
  /** Les messages par id de champ (`ingredient-3-link`…), ceux du formulaire puis ceux de l'API. */
  problems: Record<string, string>
}) {
  const units = useUnits()
  const aisles = useAisles()
  /* Par la clé de la ligne, pas par son rang : un dialogue qui répond après coup
     modifie toujours sa propre ligne, même si d'autres ont bougé entre-temps. */
  const set = (key: string, patch: Partial<IngredientRow>) =>
    onEdit((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  const groupOf = (i: number) => duplicates.find((g) => g.includes(i))

  return (
    <div id="ingredients">
      <p className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
        Ingrédients <RequiredMark />
        <InfoPopover label="Liste commune, facultatif, caché au client, à vérifier : de quoi s’agit-il ?">
          Tapez un nom et choisissez l’ingrédient dans la liste commune : c’est
          d’elle que se calculent les régimes, les allergènes et les saisons. S’il n’y
          est pas, créez le vôtre sans quitter la recette : il reste « à valider »
          jusqu’à ce que Lab’s Food le reprenne. « Facultatif » : ses
          allergènes ne comptent que « si utilisé ». « Caché au client » retire la ligne
          de la fiche du client, mais pas de la liste de courses. Le lien, facultatif,
          dit où acheter l’ingrédient. Un ingrédient « à vérifier » vient d’une recette
          importée : reliez-le à la liste, relisez-le, puis indiquez qu’il est vérifié —
          tant qu’il ne l’est pas, la fiche n’est pas Prête.
        </InfoPopover>
      </p>
      {value.length === 0 ? (
        <p className="mb-2 text-[13px] text-ink-soft">
          Aucun ingrédient : pas de liste de courses pour ce plat.
        </p>
      ) : (
        <ul className="mb-2 space-y-2">
          {value.map((ing, i) => {
            const complet = ingredientReady(ing)
            const amorcee = ingredientStarted(ing)
            const dup = groupOf(i)
            const refused = unlinked.includes(i)
            const linked = Boolean(ing.catalogIngredientId)
            const toTaste = ing.unit === TO_TASTE
            const qtyBad = ing.qty.trim() !== '' && !qtyValid(ing.qty)
            const verifiable = lineComplete(ing)
            return (
              <li
                key={ing.key}
                className={`flex flex-wrap items-center gap-2 rounded-xl ${
                  amorcee && !complet ? 'bg-cream-soft px-2 py-2' : ''
                } ${ing.toVerify ? 'bg-amber-soft/40 px-2 py-2' : ''} ${
                  dup || refused ? 'bg-red-50 px-2 py-2 ring-1 ring-red-300' : ''
                }`}
              >
                <IngredientName
                  row={ing}
                  index={i}
                  problem={problems[`ingredient-${i}-name`]}
                  onChange={(patch) => set(ing.key, patch)}
                />
                {!toTaste && (
                  <input
                    id={`ingredient-${i}-qty`}
                    type="number"
                    step="0.001"
                    min={0}
                    max={QTY_MAX}
                    value={ing.qty}
                    onChange={(e) => set(ing.key, { qty: e.target.value })}
                    placeholder="Qté"
                    aria-label={`Quantité de l’ingrédient ${i + 1}`}
                    {...invalidProps(problems, `ingredient-${i}-qty`, qtyBad)}
                    className={`input-base w-20 shrink-0 ${qtyBad ? 'border-red-400' : ''}`}
                  />
                )}
                <select
                  id={`ingredient-${i}-unit`}
                  value={ing.unit}
                  onChange={(e) =>
                    set(
                      ing.key,
                      e.target.value === TO_TASTE
                        ? { unit: e.target.value, qty: '' }
                        : { unit: e.target.value },
                    )
                  }
                  aria-label={`Unité de l’ingrédient ${i + 1}`}
                  {...invalidProps(problems, `ingredient-${i}-unit`)}
                  className="input-base w-32 shrink-0"
                >
                  <option value="">Unité</option>
                  {units.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.label}
                    </option>
                  ))}
                </select>
                {!linked && (
                  <select
                    id={`ingredient-${i}-aisle`}
                    value={ing.aisle ?? ''}
                    onChange={(e) => set(ing.key, { aisle: e.target.value })}
                    aria-label={`Rayon de l’ingrédient ${i + 1}`}
                    className="input-base w-40 shrink-0"
                  >
                    <option value="">Rayon</option>
                    {aisles.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => onEdit((rows) => rows.filter((r) => r.key !== ing.key))}
                  aria-label={`Retirer ${ing.name || 'cet ingrédient'}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>

                {qtyBad && (
                  <p role="alert" className="w-full text-xs text-red-700">
                    La quantité est un nombre au-dessus de 0, jusqu’à 100 000, avec 3 décimales
                    au plus.
                  </p>
                )}
                {/* Ce que le formulaire ou l'API refuse sur cette ligne, champ par champ. */}
                {Object.entries(problems)
                  .filter(([id]) => id.startsWith(`ingredient-${i}-`))
                  .map(([id, text]) => (
                    <p key={id} id={`${id}-problem`} role="alert" className="w-full text-xs font-semibold text-red-700">
                      {text}
                    </p>
                  ))}

                {dup && (
                  <p
                    role="alert"
                    className="flex w-full items-start gap-1.5 text-xs font-semibold text-red-700"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span>
                      Même ingrédient que{' '}
                      {dup
                        .filter((j) => j !== i)
                        .map((j) => `la ligne ${j + 1}`)
                        .join(', ')}{' '}
                      : fusionnez-les en une seule (additionnez les quantités).
                    </span>
                  </p>
                )}

                {refused && (
                  <p
                    role="alert"
                    className="flex w-full items-start gap-1.5 text-xs font-semibold text-red-700"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    Cette ligne n’est pas reliée à la liste commune, ou son ingrédient y est
                    incomplet : la confirmation des allergènes est refusée tant que c’est le cas.
                  </p>
                )}

                {ing.rawText && (ing.toVerify || !linked) && (
                  <p className="w-full text-xs text-[#8B6200]">
                    Écrit à l’origine : <span className="font-semibold">« {ing.rawText} »</span>
                  </p>
                )}
                {amorcee && !linked && (
                  <p className="w-full text-xs font-semibold text-[#8B6200]">
                    {ing.toVerify
                      ? 'À vérifier : choisissez l’ingrédient dans la liste, ou créez-le, pour relier cette ligne.'
                      : 'Pas reliée à la liste : choisissez un ingrédient dans les suggestions, ou créez-le. Sans lien, la fiche n’est pas Prête.'}
                  </p>
                )}
                {linked && ing.aisle && (
                  <p className="w-full text-xs text-ink-soft">
                    Rayon : {aisleLabel(ing.aisle, aisles)}
                  </p>
                )}

                <div className="flex w-full flex-wrap items-center gap-2">
                  <input
                    id={`ingredient-${i}-precision`}
                    value={ing.precision}
                    maxLength={INGREDIENT_MAX.precision}
                    {...invalidProps(problems, `ingredient-${i}-precision`)}
                    onChange={(e) => set(ing.key, { precision: e.target.value })}
                    placeholder="Précision : bio, fermier…"
                    aria-label={`Précision de l’ingrédient ${i + 1}`}
                    className="input-base min-w-32 flex-1 py-1.5 text-[13px]"
                  />
                  <input
                    id={`ingredient-${i}-preparation`}
                    value={ing.preparation}
                    maxLength={INGREDIENT_MAX.preparation}
                    {...invalidProps(problems, `ingredient-${i}-preparation`)}
                    onChange={(e) => set(ing.key, { preparation: e.target.value })}
                    placeholder="Préparation : émincé, en dés…"
                    aria-label={`Préparation de l’ingrédient ${i + 1}`}
                    className="input-base min-w-32 flex-1 py-1.5 text-[13px]"
                  />
                  <input
                    id={`ingredient-${i}-group`}
                    value={ing.group}
                    maxLength={INGREDIENT_MAX.group}
                    {...invalidProps(problems, `ingredient-${i}-group`)}
                    onChange={(e) => set(ing.key, { group: e.target.value })}
                    placeholder="Groupe : Pour la sauce…"
                    aria-label={`Groupe de l’ingrédient ${i + 1}`}
                    className="input-base min-w-32 flex-1 py-1.5 text-[13px]"
                  />
                </div>
                <div className="flex w-full flex-wrap items-center gap-2">
                  <input
                    id={`ingredient-${i}-link`}
                    type="url"
                    value={ing.link}
                    maxLength={INGREDIENT_MAX.link}
                    onChange={(e) => set(ing.key, { link: e.target.value })}
                    placeholder="Lien (facultatif) : https://…"
                    aria-label={`Lien de l’ingrédient ${i + 1}`}
                    {...invalidProps(problems, `ingredient-${i}-link`)}
                    className="input-base min-w-40 flex-1 py-1.5 text-[13px]"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-mid">
                    <input
                      type="checkbox"
                      checked={ing.fixedQuantity}
                      onChange={(e) => set(ing.key, { fixedQuantity: e.target.checked })}
                      aria-label={`Quantité fixe, ingrédient ${i + 1}`}
                      className="h-3.5 w-3.5 accent-navy"
                    />
                    Quantité fixe
                  </label>
                  <InfoPopover label="Que fait « Quantité fixe » ?">
                    Cette quantité ne suit pas le nombre de personnes : pour 3 ou pour 12
                    personnes, la liste de courses garde la même quantité (1 sachet de
                    levure, 1 moule, 1 feuille de laurier). Toutes les autres quantités
                    sont calculées au prorata. Vous pouvez toujours ajuster les portions
                    d’un plat dans la prestation.
                  </InfoPopover>
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-mid">
                    <input
                      type="checkbox"
                      checked={ing.optional}
                      onChange={(e) => set(ing.key, { optional: e.target.checked })}
                      aria-label={`Facultatif, ingrédient ${i + 1}`}
                      className="h-3.5 w-3.5 accent-navy"
                    />
                    Facultatif
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-mid">
                    <input
                      type="checkbox"
                      checked={ing.hiddenFromClient}
                      onChange={(e) => set(ing.key, { hiddenFromClient: e.target.checked })}
                      aria-label={`Caché au client, ingrédient ${i + 1}`}
                      className="h-3.5 w-3.5 accent-navy"
                    />
                    Caché au client
                  </label>
                  {ing.toVerify && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-[#8B6200]">
                      À vérifier
                      {/* Une ligne incomplète qui ne serait plus « à vérifier » sortirait de
                          l'envoi, et la fiche la perdrait au prochain enregistrement. */}
                      <button
                        type="button"
                        onClick={() => set(ing.key, { toVerify: false })}
                        disabled={!verifiable}
                        aria-describedby={verifiable ? undefined : `ingredient-${i}-verify-why`}
                        className="underline underline-offset-2 hover:text-navy disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
                      >
                        C’est vérifié
                      </button>
                    </span>
                  )}
                </div>
                {ing.toVerify && !verifiable && (
                  <p id={`ingredient-${i}-verify-why`} className="w-full text-xs text-[#8B6200]">
                    Pour la dire vérifiée, complétez la ligne : le nom, la quantité et l’unité (ou
                    « selon le goût »).
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <ProblemText id="ingredients" msgs={problems} />
      <button
        type="button"
        onClick={() => onEdit((rows) => [...rows, newIngredientRow()])}
        className="btn btn-outline text-xs"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter un ingrédient
      </button>
    </div>
  )
}

/**
 * Le nom d'un ingrédient, avec les suggestions de la liste commune (§4.10).
 * Choisir une suggestion relie la ligne ; retaper le nom la délie. Quand rien
 * ne correspond, « Créer « … » » ouvre la création, sans quitter la recette.
 *
 * Relier une ligne est exigé pour « Prête » : tout se fait aussi au clavier,
 * comme une liste déroulante (le motif « combobox ») — flèches pour parcourir
 * les suggestions et « Créer », Entrée pour choisir, Échap pour fermer. Le focus
 * reste dans le champ ; l'option désignée est annoncée (`aria-activedescendant`).
 */
function IngredientName({
  row,
  index,
  problem,
  onChange,
}: {
  row: IngredientRow
  index: number
  /** Un refus sur le nom : le message est affiché sous la ligne, le champ y renvoie. */
  problem?: string
  onChange: (patch: Partial<IngredientRow>) => void
}) {
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  /** L'option désignée au clavier (flèches) ; -1 : aucune. */
  const [active, setActive] = useState(-1)
  const uid = useId()
  const listId = `${uid}-suggestions`
  const optionId = (k: number) => `${uid}-option-${k}`
  /** Le focus rendu au champ par le dialogue qui se ferme n'ouvre pas les suggestions. */
  const skipOpen = useRef(false)
  const closeDialog = () => {
    skipOpen.current = true
    setTimeout(() => {
      skipOpen.current = false
    }, 200)
    setCreating(false)
  }
  const allergens = useAllergens(REGULATED_ALLERGENS)
  const term = open && !row.catalogIngredientId ? row.name : ''
  const search = useIngredientSearch(term)
  const matches = search.data ?? []
  const typed = term.trim()
  const exact = matches.some((m) => m.name.toLowerCase() === typed.toLowerCase())
  const canCreate = typed.length >= 2 && !search.isFetching && !exact
  /* Les options, dans l'ordre : les suggestions, puis « Créer ». */
  const count = matches.length + (canCreate ? 1 : 0)
  const shown = open && count > 0
  const current = shown && active >= 0 && active < count ? active : -1

  /* L'option désignée reste visible quand la liste défile. */
  useEffect(() => {
    if (current >= 0) document.getElementById(optionId(current))?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `optionId` ne dépend que de `uid`, listé.
  }, [current, uid])

  /**
   * Relie la ligne à une entrée : son rayon, et « caché » prérempli pour un
   * basique. Les allergènes de l'ancienne entrée ne valent plus : l'API écrira
   * ceux de la nouvelle au prochain enregistrement.
   */
  const link = (m: LinkedIngredient) => {
    onChange({
      name: m.name,
      catalogIngredientId: m.id,
      ...(m.aisle !== undefined ? { aisle: m.aisle ?? '' } : {}),
      ...(m.isBasic !== undefined ? { hiddenFromClient: m.isBasic } : {}),
      allergens: null,
      incomplete: null,
    })
    setOpen(false)
    setActive(-1)
    closeDialog()
  }

  /** Choisit l'option `k` : relie la ligne à la suggestion, ou ouvre la création. */
  const choose = (k: number) => {
    const m = matches[k]
    if (m) {
      link({ id: m.id, name: m.name, aisle: m.aisle, isBasic: m.isBasic })
      return
    }
    setCreating(true)
    setOpen(false)
    setActive(-1)
  }

  return (
    <div
      className="relative min-w-32 flex-1"
      onBlur={(e) => {
        // Le focus reste dans le bloc (une suggestion) : la liste reste ouverte.
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setOpen(false)
        setActive(-1)
      }}
    >
      <input
        value={row.name}
        maxLength={INGREDIENT_MAX.name}
        onChange={(e) => {
          // Retaper le nom délie la ligne : ce que l'API avait écrit pour l'entrée ne vaut plus.
          onChange({
            name: e.target.value,
            catalogIngredientId: null,
            allergens: null,
            incomplete: null,
          })
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => {
          if (!skipOpen.current) setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const down = e.key === 'ArrowDown'
            setOpen(true)
            setActive((a) =>
              count === 0 ? -1 : a < 0 || a >= count ? (down ? 0 : count - 1) : (a + (down ? 1 : -1) + count) % count,
            )
          } else if (e.key === 'Enter' && shown) {
            // Liste ouverte : Entrée choisit, et n'enregistre pas le plat.
            e.preventDefault()
            if (current >= 0) choose(current)
          } else if (e.key === 'Escape' && shown) {
            e.preventDefault()
            setOpen(false)
            setActive(-1)
          }
        }}
        placeholder="Poulet fermier"
        id={`ingredient-${index}-name`}
        role="combobox"
        aria-label={`Ingrédient ${index + 1}`}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `ingredient-${index}-name-problem` : undefined}
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={current >= 0 ? optionId(current) : undefined}
        className={`input-base w-full ${row.catalogIngredientId ? 'pr-16' : ''}`}
      />
      {row.catalogIngredientId && (
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-mint/60 px-1.5 py-0.5 text-xs font-semibold text-mint-ink">
          liste
        </span>
      )}
      {shown && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`Suggestions pour l’ingrédient ${index + 1}`}
          className="absolute z-30 mt-1 max-h-64 w-full min-w-64 overflow-y-auto rounded-xl border border-[rgba(31,42,55,0.1)] bg-paper py-1 shadow-lg"
        >
          {matches.map((m, k) => (
            <li key={m.id} role="none">
              {/* Le focus reste dans le champ (`aria-activedescendant`) : l'option ne le prend pas. */}
              <button
                type="button"
                id={optionId(k)}
                role="option"
                aria-selected={current === k}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(k)}
                onClick={() => choose(k)}
                className={`block w-full px-3 py-1.5 text-left text-[13px] text-navy hover:bg-cream-soft ${
                  current === k ? 'bg-cream-soft' : ''
                }`}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  {m.name}
                  {m.private && (
                    <span className="rounded-full bg-amber-soft px-1.5 py-0.5 text-xs font-semibold text-[#8B6200]">
                      à valider
                    </span>
                  )}
                </span>
                {m.aliases.length > 0 && (
                  <span className="block text-xs text-ink-soft">{m.aliases.join(', ')}</span>
                )}
                <span className="mt-0.5 flex flex-wrap gap-1">
                  {m.allergensNone ? (
                    <span className="text-xs text-ink-soft">aucun allergène</span>
                  ) : (
                    m.allergens.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700"
                      >
                        {refLabel(allergens, a)}
                      </span>
                    ))
                  )}
                </span>
              </button>
            </li>
          ))}
          {canCreate && (
            <li role="none">
              <button
                type="button"
                id={optionId(matches.length)}
                role="option"
                aria-selected={current === matches.length}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(matches.length)}
                onClick={() => choose(matches.length)}
                className={`block w-full border-t border-[rgba(31,42,55,0.08)] px-3 py-2 text-left text-[13px] font-semibold text-navy hover:bg-cream-soft ${
                  current === matches.length ? 'bg-cream-soft' : ''
                }`}
              >
                Créer « {typed} »
              </button>
            </li>
          )}
        </ul>
      )}
      {creating && (
        <IngredientCreateDialog
          open
          initialName={row.name.trim()}
          onClose={closeDialog}
          onLinked={link}
        />
      )}
    </div>
  )
}
