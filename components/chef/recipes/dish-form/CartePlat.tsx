'use client'

import { Hint } from '@/components/shared/Hint'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { COUNTRIES_ALPHA } from '@/lib/chef/countries'
import { DISH_LIMITS, FREE_LIST_LIMITS } from '@/lib/recipe-fields'
import { DIFFICULTY_LABEL, type Difficulty } from '@/lib/api/chef-catalog'
import { Field, FreeList, Group, ProblemText } from './Champs'
import { PhotoField } from './PhotoField'
import type { Fiche } from './types'

/** Le plat : nom, description, origine, temps, photo. */
export function CartePlat({ f }: { f: Fiche }) {
  const {
    summaries, notesOf, blank, d, set, invalid, fieldMsgs, categories, dish, equipment,
    setEquipment,
  } = f
  return (
    <Group
      title="Le plat"
      summary={summaries.plat}
      notes={notesOf('plat')}
      defaultOpen={blank}
    >
      <Field label="Nom" required>
        <input
          id="dish-name"
          value={d.name}
          maxLength={DISH_LIMITS.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="Poulet rôti aux herbes"
          {...invalid('dish-name')}
          className="input-base"
        />
        <ProblemText id="dish-name" msgs={fieldMsgs} />
      </Field>
      <Field
        label="Description courte"
        hint="Ce que le client lit sur la carte. Demandée pour publier."
      >
        <textarea
          id="dish-description"
          value={d.description ?? ''}
          maxLength={DISH_LIMITS.description}
          onChange={(e) => set('description', e.target.value)}
          rows={3}
          placeholder="Poulet fermier rôti, thym et romarin, pommes de terre grenaille."
          {...invalid('dish-description')}
          className="input-base resize-y"
        />
        <ProblemText id="dish-description" msgs={fieldMsgs} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Pays d’origine"
          hint="Facultatif. Il colore la carte culinaire du client."
          popover={
            <InfoPopover label="L’origine est-elle obligatoire ?">
              Non. Sans pays choisi, la fiche indique « Non spécifié ». L’origine
              n’empêche ni « Prête » ni la publication.
            </InfoPopover>
          }
        >
          <select
            id="dish-country"
            value={d.country ?? ''}
            onChange={(e) => set('country', e.target.value)}
            className="input-base"
          >
            <option value="">Non spécifié</option>
            {COUNTRIES_ALPHA.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Place dans le repas" required>
          <select
            id="dish-category"
            value={d.category ?? ''}
            onChange={(e) => set('category', e.target.value)}
            className="input-base"
          >
            <option value="">À préciser</option>
            {categories.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Hint id="recette-temps-prives">
        Les temps de préparation et de cuisson ne sont pas montrés aux clients :
        ils restent dans votre espace.
      </Hint>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field
          label="Portions"
          required
          hint="1 portion = 1 personne."
          popover={
            <InfoPopover label="Comment les portions sont-elles utilisées ?">
              Les quantités de la recette sont écrites pour ce nombre de portions.
              Dans chaque prestation, elles sont recalculées au prorata des
              personnes réservées : pour 5 personnes, une recette de 7 portions est
              multipliée par 5/7. Les quantités fixes ne bougent pas, et vous pouvez
              ajuster les portions d’un plat dans la prestation. Le client, lui, ne
              voit que des personnes.
            </InfoPopover>
          }
        >
          <input
            id="dish-portions"
            type="number"
            min={DISH_LIMITS.portions.min}
            max={DISH_LIMITS.portions.max}
            step={1}
            value={d.portions ?? 4}
            onChange={(e) => set('portions', Number(e.target.value))}
            {...invalid('dish-portions')}
            className="input-base"
          />
          <ProblemText id="dish-portions" msgs={fieldMsgs} />
        </Field>
        <Field label="Prépa (min)" required>
          <input
            id="dish-prep"
            type="number"
            min={1}
            max={DISH_LIMITS.minutes}
            step={1}
            value={d.prepMinutes}
            onChange={(e) => set('prepMinutes', Number(e.target.value))}
            {...invalid('dish-prep')}
            className="input-base"
          />
          <ProblemText id="dish-prep" msgs={fieldMsgs} />
        </Field>
        <Field label="Cuisson (min)" required hint="0 si le plat ne cuit pas.">
          <input
            id="dish-cook"
            type="number"
            min={0}
            max={DISH_LIMITS.minutes}
            step={1}
            value={d.cookMinutes ?? ''}
            onChange={(e) =>
              set('cookMinutes', e.target.value ? Number(e.target.value) : null)
            }
            {...invalid('dish-cook')}
            className="input-base"
          />
          <ProblemText id="dish-cook" msgs={fieldMsgs} />
        </Field>
        <Field label="Difficulté">
          <select
            id="dish-difficulty"
            value={d.difficulty ?? ''}
            onChange={(e) => set('difficulty', (e.target.value || null) as Difficulty)}
            className="input-base"
          >
            {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((k) => (
              <option key={k} value={k}>
                {DIFFICULTY_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field
        label="Photo du plat"
        hint="Une vraie photo de votre plat, pas une image générée."
        popover={
          <InfoPopover label="Pourquoi une vraie photo ?">
            Le client réserve sur ce qu’il voit : la photo doit montrer votre plat.
            Une image générée peut être retirée par l’équipe. Pour l’instant, une
            fiche sans photo se publie quand même ; ce ne sera bientôt plus le cas.
          </InfoPopover>
        }
      >
        <div id="dish-photo">
          <PhotoField dish={dish} />
        </div>
      </Field>
      <div>
        <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Matériel <span className="font-normal text-ink-soft">(facultatif)</span>
          <InfoPopover label="Le matériel est-il contrôlé ?">
            Non, jamais. C’est un mémo pour vous : il figure sur la fiche et sur le
            PDF, et n’empêche ni « Prête » ni la publication.
          </InfoPopover>
        </p>
        <FreeList
          id="dish-equipment"
          limits={FREE_LIST_LIMITS.equipment}
          problem={fieldMsgs['dish-equipment']}
          value={equipment}
          onChange={setEquipment}
          items={d.equipment}
          onAdd={(v) => set('equipment', [...d.equipment, v])}
          onRemove={(v) => set('equipment', d.equipment.filter((x) => x !== v))}
          placeholder="Cocotte en fonte, mixeur plongeant…"
        />
      </div>
    </Group>
  )
}
