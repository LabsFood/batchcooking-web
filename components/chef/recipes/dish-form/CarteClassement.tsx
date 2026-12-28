'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { DECLARED_DIETS, refLabel } from '@/lib/api/referentials'
import { FREE_LIST_LIMITS, MONTHS, seasonsLine } from '@/lib/recipe-fields'
import { Chips, FreeList, Group, ProblemText } from './Champs'
import type { Fiche } from './types'

/** Le classement (§4.8) : régimes, saisons, profils, étiquettes. */
export function CarteClassement({ f }: { f: Fiche }) {
  const {
    summaries, notesOf, dish, computedDiets, d, set, diets, toggle, fieldMsgs, customDiet,
    setCustomDiet, profiles, personalTag, setPersonalTag,
  } = f
  return (
    <Group
      title="Classement"
      summary={summaries.classement}
      notes={notesOf('classement')}
      hint="Ce qui aide le client à trouver le plat. Rien ici n’empêche de publier."
    >
      <div>
        <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Régimes calculés
          <InfoPopover label="D’où viennent les régimes calculés ?">
            De la liste commune d’ingrédients : un régime s’affiche quand tous les
            ingrédients le permettent. Ils ne se modifient pas à la main. Tant
            qu’une ligne n’est pas reliée à la liste, rien n’est calculé. Le client
            lit « selon les produits achetés ».
          </InfoPopover>
        </p>
        {!dish ? (
          <p className="text-[13px] text-ink-soft">Calculés après le premier enregistrement.</p>
        ) : dish.computedDiets === null ? (
          <p className="text-[13px] text-ink-mid">
            Non calculé
            {dish.classification.unlinkedLines > 0 &&
              ` : ${dish.classification.unlinkedLines} ligne${
                dish.classification.unlinkedLines > 1 ? 's' : ''
              } à relier à la liste commune (choisissez l’ingrédient dans les suggestions).`}
          </p>
        ) : dish.computedDiets.length === 0 ? (
          <p className="text-[13px] text-ink-mid">Aucun régime commun à tous les ingrédients.</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {dish.computedDiets.map((c) => (
              <li
                key={c}
                className="rounded-full bg-mint/50 px-3 py-1.5 text-xs font-semibold text-mint-ink"
              >
                {refLabel(computedDiets, c)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div id="dish-declared-diets">
        <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Régimes déclarés
          <InfoPopover label="Pourquoi déclarer halal ou casher ?">
            Aucun ingrédient ne prouve qu’un plat est halal ou casher : c’est vous
            qui le déclarez, sous votre responsabilité.
          </InfoPopover>
        </p>
        <Chips
          options={DECLARED_DIETS}
          selected={d.declaredDiets}
          onToggle={(c) =>
            set(
              'declaredDiets',
              d.declaredDiets.includes(c)
                ? d.declaredDiets.filter((x) => x !== c)
                : [...d.declaredDiets, c],
            )
          }
        />
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-navy">
          Régimes indiqués par vous
        </p>
        <p className="mb-2 text-xs leading-relaxed text-ink-soft">
          Montrés tant que le calcul ne se fait pas. Une carte n’est « sans gluten »
          que si tous ses plats le sont.
        </p>
        <Chips
          options={diets}
          selected={d.diets ?? []}
          onToggle={(c) => toggle('diets', c)}
        />
        <div className="mt-2">
          <FreeList
            id="dish-custom-diets"
            limits={FREE_LIST_LIMITS.customDiets}
            problem={fieldMsgs['dish-custom-diets']}
            value={customDiet}
            onChange={setCustomDiet}
            items={d.customDiets ?? []}
            onAdd={(v) => set('customDiets', [...(d.customDiets ?? []), v])}
            onRemove={(v) =>
              set('customDiets', (d.customDiets ?? []).filter((x) => x !== v))
            }
            placeholder="Autre régime"
          />
        </div>
      </div>

      <div id="dish-seasons">
        <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Saisons
          <InfoPopover label="Comment les saisons sont-elles calculées ?">
            Les mois que partagent les ingrédients de saison de la liste commune ;
            « toute l’année » s’il n’y en a pas. Vous pouvez choisir vos propres
            mois : ils remplacent le calcul.
          </InfoPopover>
        </p>
        <p className="mb-2 text-xs text-ink-mid">
          {d.seasonsOverride.length
            ? `Vos mois : ${seasonsLine(d.seasonsOverride)}`
            : dish?.classification.computedSeasonMonths
              ? `Calculées : ${seasonsLine(dish.classification.computedSeasonMonths)}`
              : 'Non calculées pour l’instant.'}
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {MONTHS.map((m, i) => {
            const on = d.seasonsOverride.includes(i + 1)
            return (
              <li key={m}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set(
                      'seasonsOverride',
                      on
                        ? d.seasonsOverride.filter((x) => x !== i + 1)
                        : [...d.seasonsOverride, i + 1].sort((a, b) => a - b),
                    )
                  }
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                    on ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid hover:text-navy'
                  }`}
                >
                  {m}
                </button>
              </li>
            )
          })}
        </ul>
        {d.seasonsOverride.length > 0 && (
          <button
            type="button"
            onClick={() => set('seasonsOverride', [])}
            className="mt-2 text-xs text-ink-mid underline underline-offset-2 hover:text-navy"
          >
            Revenir aux saisons calculées
          </button>
        )}
      </div>

      <div id="dish-profiles">
        <p className="mb-1.5 text-[13px] font-semibold text-navy">Profils</p>
        <Chips
          options={profiles}
          selected={d.profiles}
          onToggle={(c) =>
            set(
              'profiles',
              d.profiles.includes(c)
                ? d.profiles.filter((x) => x !== c)
                : [...d.profiles, c],
            )
          }
        />
        <ProblemText id="dish-profiles" msgs={fieldMsgs} />
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Étiquettes personnelles
          <InfoPopover label="Qui voit les étiquettes personnelles ?">
            Vous seul. Elles servent à ranger vos plats et ne sont jamais montrées
            aux clients.
          </InfoPopover>
        </p>
        <FreeList
          id="dish-tags"
          limits={FREE_LIST_LIMITS.personalTags}
          problem={fieldMsgs['dish-tags']}
          value={personalTag}
          onChange={setPersonalTag}
          items={d.personalTags}
          onAdd={(v) => set('personalTags', [...d.personalTags, v])}
          onRemove={(v) => set('personalTags', d.personalTags.filter((x) => x !== v))}
          placeholder="Rapide, été, best-seller…"
        />
      </div>
    </Group>
  )
}
