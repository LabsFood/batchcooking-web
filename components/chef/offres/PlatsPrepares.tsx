import { AlertTriangle } from 'lucide-react'
import { PrepareParArtemis } from '@/components/shared/PrepareParArtemis'
import type { OfferDraft } from '@/lib/api/chef-assistant'
import type { OfferDishesChoice } from './OfferDishesPicker'

/** Écrit dans la demande au fil d'une phrase : une majuscule, puisque c'est un nom de plat. */
const nomDePlat = (mots: string) => mots.charAt(0).toUpperCase() + mots.slice(1)

/** Ce qu'Artemis propose de cocher : des plats publiés, et des plats express à écrire. */
export const choixPrepare = (prepare: OfferDraft | undefined): OfferDishesChoice => ({
  menuIds: [],
  dishIds: prepare?.dishes.map((d) => d.id) ?? [],
  express: prepare?.express.map((name) => ({ name: nomDePlat(name) })) ?? [],
})

export const aPrepare = (prepare: OfferDraft | undefined): prepare is OfferDraft =>
  !!prepare && prepare.dishes.length + prepare.express.length > 0

/** Cochés d'avance ; décocher ne les fait pas disparaître, on peut changer d'avis. */
export function PlatsPrepares({
  prepare,
  choix,
  onChange,
}: {
  prepare: OfferDraft
  choix: OfferDishesChoice
  onChange: (choix: OfferDishesChoice) => void
}) {
  const basculerPlat = (id: string) =>
    onChange({
      ...choix,
      dishIds: choix.dishIds.includes(id)
        ? choix.dishIds.filter((x) => x !== id)
        : [...choix.dishIds, id],
    })
  const basculerExpress = (name: string) =>
    onChange({
      ...choix,
      express: choix.express.some((e) => e.name === name)
        ? choix.express.filter((e) => e.name !== name)
        : [...choix.express, { name }],
    })

  return (
    <div>
      <PrepareParArtemis />
      <ul className="mt-2 divide-y divide-[var(--line)]">
        {prepare.dishes.map((d) => (
          <Case
            key={d.id}
            nom={d.name}
            detail={`votre plat publié${d.answers ? ` · pour « ${d.answers} »` : ''}`}
            coche={choix.dishIds.includes(d.id)}
            onChange={() => basculerPlat(d.id)}
          />
        ))}
        {prepare.express.map(nomDePlat).map((nom) => (
          <Case
            key={nom}
            nom={nom}
            detail="plat express, à écrire pour cette demande"
            coche={choix.express.some((e) => e.name === nom)}
            onChange={() => basculerExpress(nom)}
          />
        ))}
      </ul>
    </div>
  )
}

function Case({
  nom,
  detail,
  coche,
  onChange,
}: {
  nom: string
  detail: string
  coche: boolean
  onChange: () => void
}) {
  return (
    <li>
      <label className="flex min-h-[52px] cursor-pointer items-center gap-3 py-2.5">
        <input
          type="checkbox"
          checked={coche}
          onChange={onChange}
          className="h-5 w-5 shrink-0 accent-navy"
        />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-navy">{nom}</span>
          <span className="block text-[13px] text-ink-mid">{detail}</span>
        </span>
      </label>
    </li>
  )
}

/** Un plat demandé qu'on n'a pas coché à cause d'une allergie : jamais passé sous silence. */
export function PlatsEcartes({ prepare, prenom }: { prepare: OfferDraft; prenom: string }) {
  if (prepare.withheld.length === 0 && !prepare.allergiesUnknown) return null
  return (
    <p className="mt-3 flex items-start gap-2.5 rounded-xl bg-[var(--bad-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-[var(--bad-ink)]">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>
        {prepare.withheld.length > 0 && (
          <>
            Pas cochés, à cause d’une allergie de {prenom} : {prepare.withheld.join(', ')}.{' '}
          </>
        )}
        {prepare.allergiesUnknown &&
          `${prenom} n’a pas encore déclaré ses allergies : demandez-les-lui avant d’envoyer.`}
      </span>
    </p>
  )
}
