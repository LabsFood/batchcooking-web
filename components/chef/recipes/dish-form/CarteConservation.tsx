'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { DISH_LIMITS, FREEZER_MONTHS, THAWING_MAX, STORAGE_METHODS } from '@/lib/recipe-fields'
import { enumeration } from './controles'
import { Chips, Field, Group, Note, ProblemText, RequiredMark } from './Champs'
import type { Fiche } from './types'

/** Après la session : réchauffage et conservation. */
export function CarteConservation({ f }: { f: Fiche }) {
  const {
    summaries, notesOf, conservationNotes, reheatModes, d, set, invalid, fieldMsgs,
    reheatNoteMissing, reheatNoteLost, reheatLost, setD, freezeYes, storageIncomplet,
  } = f
  return (
    <Group
      title="Réchauffage et conservation"
      summary={summaries.conservation}
      notes={notesOf('conservation', conservationNotes)}
      hint="Ce que le client lit dans son espace, plusieurs jours après votre passage."
    >
      <div id="reheat-modes">
        <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Se réchauffe au <RequiredMark />
          <InfoPopover label="Changer le réchauffage crée-t-il une version ?">
            Non. Les modes et les consignes de réchauffage s’appliquent dès
            l’enregistrement, même sur un plat publié : ni nouvelle version, ni
            nouvelle confirmation des allergènes.
          </InfoPopover>
        </p>
        <Chips
          options={reheatModes}
          selected={d.reheatModes}
          onToggle={(c) =>
            set(
              'reheatModes',
              d.reheatModes.includes(c)
                ? d.reheatModes.filter((x) => x !== c)
                : [...d.reheatModes, c],
            )
          }
        />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="Température (°C)">
          <input
            id="reheat-temperature"
            type="number"
            min={0}
            max={DISH_LIMITS.reheatTemperature}
            step={1}
            value={d.reheatTemperature}
            onChange={(e) => set('reheatTemperature', e.target.value)}
            placeholder="160"
            {...invalid('reheat-temperature')}
            className="input-base"
          />
          <ProblemText id="reheat-temperature" msgs={fieldMsgs} />
        </Field>
        <Field label="Durée (min)">
          <input
            id="reheat-minutes"
            type="number"
            min={0}
            max={DISH_LIMITS.reheatMinutes}
            step={1}
            value={d.reheatMinutes}
            onChange={(e) => set('reheatMinutes', e.target.value)}
            placeholder="15"
            {...invalid('reheat-minutes')}
            className="input-base"
          />
          <ProblemText id="reheat-minutes" msgs={fieldMsgs} />
        </Field>
        <Field label="Contenant conseillé">
          <input
            id="reheat-container"
            value={d.reheatContainer}
            maxLength={DISH_LIMITS.container}
            onChange={(e) => set('reheatContainer', e.target.value)}
            placeholder="Plat en verre"
            {...invalid('reheat-container')}
            className="input-base"
          />
          <ProblemText id="reheat-container" msgs={fieldMsgs} />
        </Field>
      </div>
      <Field
        label="Consignes de réchauffage"
        required
        hint="Une phrase, celle que vous diriez de vive voix. Demandée pour que la fiche soit Prête."
      >
        <input
          id="reheat-note"
          {...invalid('reheat-note', reheatNoteMissing)}
          value={d.reheatNote}
          onChange={(e) => set('reheatNote', e.target.value)}
          placeholder="Ajoutez une cuillère de bouillon pour éviter le dessèchement."
          maxLength={DISH_LIMITS.reheatNote}
          className="input-base"
        />
        <ProblemText id="reheat-note" msgs={fieldMsgs} />
      </Field>
      {reheatNoteMissing && (
        <Note>Les consignes de réchauffage sont nécessaires pour que la fiche soit Prête.</Note>
      )}
      {reheatNoteLost && (
        <Note>
          {`${enumeration(reheatLost).replace(/^./, (c) => c.toUpperCase())} ne s’enregistre${
            reheatLost.length > 1 || reheatLost[0] === 'les consignes' ? 'nt' : ''
          } qu’avec un mode de réchauffage : cochez-en un plus haut.`}
        </Note>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Conserver au" required>
          <select
            id="storage-method"
            value={d.storageMethod}
            onChange={(e) => set('storageMethod', e.target.value)}
            className="input-base"
          >
            <option value="">Non précisé</option>
            {STORAGE_METHODS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Jours de conservation" required>
          <input
            id="storage-days"
            type="number"
            min={0}
            max={DISH_LIMITS.storageDays}
            step={1}
            value={d.storageDays}
            onChange={(e) => set('storageDays', e.target.value)}
            placeholder="3"
            {...invalid('storage-days', Boolean(d.storageMethod) && !d.storageDays.trim())}
            className="input-base"
          />
          <ProblemText id="storage-days" msgs={fieldMsgs} />
        </Field>
        <Field label="Contenant">
          <input
            id="storage-container"
            value={d.storageContainer}
            maxLength={DISH_LIMITS.container}
            onChange={(e) => set('storageContainer', e.target.value)}
            placeholder="Boîte hermétique"
            {...invalid('storage-container')}
            className="input-base"
          />
          <ProblemText id="storage-container" msgs={fieldMsgs} />
        </Field>
      </div>

      <fieldset
        id="storage-freezable"
        role="radiogroup"
        aria-required
        aria-describedby="storage-freezable-hint"
      >
        <legend className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          Congelable <RequiredMark />
          <InfoPopover label="Pourquoi dire si le plat se congèle ?">
            Le client lit la réponse dans sa fiche. Si le plat se congèle, dites pour
            combien de mois (3 par défaut) et, si vous le souhaitez, comment le
            décongeler. Une fiche écrite avant cette
            question n’a pas de réponse : elle reste « à préciser » jusqu’à ce que vous
            choisissiez, et ce n’est pas un « non ».
          </InfoPopover>
        </legend>
        <div className="flex flex-wrap gap-4">
          {(
            [
              ['yes', 'Oui'],
              ['no', 'Non'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="inline-flex items-center gap-2 text-[13px] text-navy">
              <input
                type="radio"
                name="storage-freezable"
                value={value}
                checked={d.storageFreezable === value}
                onChange={() =>
                  setD((p) => ({
                    ...p,
                    storageFreezable: value,
                    // « Oui » propose 3 mois, sans écraser une durée déjà saisie.
                    storageMonths:
                      value === 'yes' && !p.storageMonths.trim() ? '3' : p.storageMonths,
                  }))
                }
                className="h-4 w-4 accent-navy"
              />
              {label}
            </label>
          ))}
        </div>
        <p id="storage-freezable-hint" className="mt-1 text-xs text-ink-soft">
          {d.storageFreezable === ''
            ? 'À préciser : demandé pour que la fiche soit Prête.'
            : 'Vous pouvez changer votre réponse à tout moment.'}
        </p>
      </fieldset>

      {freezeYes && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field
            label="Se garde au congélateur (mois)"
            required
            hint={`Un nombre entier de ${FREEZER_MONTHS.min} à ${FREEZER_MONTHS.max}.`}
          >
            <input
              id="storage-months"
              type="number"
              min={FREEZER_MONTHS.min}
              max={FREEZER_MONTHS.max}
              step={1}
              value={d.storageMonths}
              onChange={(e) => set('storageMonths', e.target.value)}
              placeholder="3"
              {...invalid('storage-months')}
              className="input-base"
            />
            <ProblemText id="storage-months" msgs={fieldMsgs} />
          </Field>
          <Field
            label="Comment le décongeler"
            className="sm:col-span-2"
            hint={`Facultatif. ${d.storageThawing.length} / ${THAWING_MAX} caractères.`}
          >
            <input
              id="storage-thawing"
              value={d.storageThawing}
              maxLength={THAWING_MAX}
              onChange={(e) => set('storageThawing', e.target.value)}
              placeholder="Une nuit au réfrigérateur, puis au four."
              {...invalid('storage-thawing')}
              className="input-base"
            />
            <ProblemText id="storage-thawing" msgs={fieldMsgs} />
          </Field>
        </div>
      )}
      {freezeYes && !d.storageMonths.trim() && (
        <Note>
          Un plat congelable demande le nombre de mois de conservation pour que la
          fiche soit Prête.
        </Note>
      )}

      {storageIncomplet && (
        <Note>
          La conservation ne s’enregistre qu’avec un lieu et un nombre de jours.
        </Note>
      )}
    </Group>
  )
}
