'use client'

import { useId, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronUp,
  ListChecks,
  MapPin,
  Pencil,
  ShoppingBasket,
  Users,
  UtensilsCrossed,
} from 'lucide-react'
import type { PublicServiceOffer } from '@/lib/api/menus'
import { offerEuros, offerSummary, platsLabel } from '@/lib/api/service-offers'
import { personnesLabel } from '@/lib/offres/supplements'
import { cn } from '@/lib/utils'
import { Field, Partie, Stepper } from './Etapes'

/**
 * L'étape « Quand et où ? » (maquette validée par MajorD le 06/12).
 *
 * À gauche, une carte et quatre parties numérotées, comme à l'étape suivante :
 * le jour et l'heure, l'adresse, les personnes et les courses, un mot au batch
 * cooker. La formule choisie est rappelée en tête. À droite, le récapitulatif
 * reste visible en défilant. Sur téléphone, il se replie dans une barre du
 * total, au-dessus de la navigation, avec le bouton pour continuer.
 *
 * Aucune logique ici : la page garde l'état, et passe ce qu'il faut montrer.
 */
export function EtapeQuandOu({
  chefName,
  formule,
  quand,
  adresse,
  personnes,
  courses,
  notes,
  bouton,
  onContinuer,
  recap,
  total,
}: {
  chefName: string | null
  formule: {
    chargement: boolean
    offre: PublicServiceOffer | null
    plats: { id: string; name: string }[]
    /** Une formule à nombre de plats fixe dont la sélection ne tombe pas juste. */
    horsFormule: string | null
    onChanger: () => void
  }
  quand: { contenu: ReactNode; precision?: string }
  adresse: {
    rue: string
    cp: string
    onRue: (v: string) => void
    onCp: (v: string) => void
    /** Le champ ville (il propose les communes du code postal). */
    ville: ReactNode
    /** La case Monaco, quand le code postal l'appelle. */
    monaco: ReactNode
  }
  personnes: {
    valeur: number
    onChange: (n: number) => void
    detail: string
    /** Les plats en plus, quand la formule n'en fixe pas le nombre. */
    plats: { valeur: number; onChange: (n: number) => void; detail?: string } | null
  }
  courses: { parMoi: boolean; onChange: (parMoi: boolean) => void }
  notes: { valeur: string; onChange: (v: string) => void }
  bouton: { desactive: boolean; libelle: string }
  onContinuer: () => void
  recap: ReactNode
  total: { apresCredit: string | null; avant: string | null; quand: string | null }
}) {
  const prenom = chefName ? chefName.split(' ')[0] : 'Votre batch cooker'
  const offre = formule.offre

  const cta = (
    <button
      type="button"
      onClick={onContinuer}
      disabled={bouton.desactive}
      className="btn btn-primary min-h-[3.25rem] w-full justify-center text-[15px] disabled:opacity-60"
    >
      {/* Un bouton gris sans raison est une impasse : il dit ce qui manque. */}
      {bouton.libelle}
      {!bouton.desactive && <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />}
    </button>
  )

  return (
    <div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="min-w-0">
          <div className="card-shell rounded-2xl p-4 sm:p-6 lg:px-7 lg:py-6">
            <RappelFormule formule={formule} className="mb-6" />

            <div className="[&>section+section]:mt-6 [&>section+section]:border-t [&>section+section]:border-[rgba(31,42,55,0.07)] [&>section+section]:pt-6">
              <Partie
                numero={1}
                titre="Quel jour, à quelle heure ?"
                precision={quand.precision}
                precisionLarge
              >
                {quand.contenu}
              </Partie>

              <Partie
                numero={2}
                titre="Où ?"
                icone={<MapPin className="h-[18px] w-[18px]" strokeWidth={1.9} />}
              >
                <Field label="Adresse" htmlFor="reservation-rue">
                  <input
                    id="reservation-rue"
                    value={adresse.rue}
                    onChange={(e) => adresse.onRue(e.target.value)}
                    autoComplete="street-address"
                    placeholder="15 rue de la Paix"
                    className="input-base"
                  />
                </Field>
                <div className="mt-3 grid grid-cols-[7rem_minmax(0,1fr)] gap-3 sm:grid-cols-[8.75rem_minmax(0,1fr)]">
                  <Field label="Code postal" htmlFor="reservation-cp">
                    <input
                      id="reservation-cp"
                      value={adresse.cp}
                      onChange={(e) => adresse.onCp(e.target.value.replace(/\D/g, '').slice(0, 5))}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="06000"
                      className="input-base"
                    />
                  </Field>
                  <Field label="Ville" htmlFor="booking-city">
                    {adresse.ville}
                  </Field>
                </div>
                {adresse.monaco && <div className="mt-3">{adresse.monaco}</div>}
              </Partie>

              <Partie numero={3} titre="Pour combien de personnes ?">
                <div className="space-y-2.5">
                  {/* Combien ces compteurs font bouger le prix, c'est l'API qui le dit. */}
                  <Stepper
                    label="Personnes"
                    Icon={Users}
                    value={personnes.valeur}
                    setValue={personnes.onChange}
                    min={1}
                    max={20}
                    hint={personnes.detail}
                  />
                  {personnes.plats && (
                    <Stepper
                      label="Plats en plus"
                      Icon={UtensilsCrossed}
                      value={personnes.plats.valeur}
                      setValue={personnes.plats.onChange}
                      min={0}
                      max={10}
                      hint={personnes.plats.detail}
                    />
                  )}
                </div>

                {offre?.shoppingIncluded ? (
                  <ChoixCourses
                    prenom={prenom}
                    forfait={offre.shoppingFeeCents}
                    parMoi={courses.parMoi}
                    onChange={courses.onChange}
                  />
                ) : (
                  offre && (
                    <p className="mt-4 rounded-xl bg-cream-soft px-4 py-3 text-[13px] leading-relaxed text-ink-mid">
                      Les courses restent à votre charge : cette formule ne les comprend pas.
                    </p>
                  )
                )}
              </Partie>

              <Partie numero={4} titre="Un mot pour votre batch cooker" precision="facultatif">
                <label htmlFor="reservation-notes" className="sr-only">
                  Un mot pour votre batch cooker
                </label>
                <textarea
                  id="reservation-notes"
                  rows={3}
                  value={notes.valeur}
                  onChange={(e) => notes.onChange(e.target.value)}
                  placeholder="Code d’entrée, étage, goûts, matériel de cuisine…"
                  className="input-base resize-none"
                />
              </Partie>
            </div>

            <div className="mt-7 hidden lg:block">{cta}</div>
          </div>

          <button
            type="button"
            onClick={formule.onChanger}
            className="mx-auto mt-3 flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-mid hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Changer la formule ou les plats
          </button>
        </div>

        <div className="hidden lg:sticky lg:top-24 lg:block lg:self-start">{recap}</div>
      </div>

      <BarreTotal total={total} recap={recap} cta={cta} />
    </div>
  )
}

/**
 * La formule retenue, et de quoi la changer : son nom, ce qu'elle comprend,
 * les plats choisis en pastilles.
 */
function RappelFormule({
  formule,
  className,
}: {
  formule: {
    chargement: boolean
    offre: PublicServiceOffer | null
    plats: { id: string; name: string }[]
    horsFormule: string | null
    onChanger: () => void
  }
  className?: string
}) {
  const { offre, plats } = formule

  if (formule.chargement) {
    return <div className={cn('h-24 animate-pulse rounded-[14px] bg-cream-soft', className)} />
  }

  const detail = offre
    ? [
        plats.length > 0 ? platsLabel(plats.length) : offerSummary(offre),
        offre.supplements
          ? `${personnesLabel(offre.supplements.includedPersons)} comprise${offre.supplements.includedPersons > 1 ? 's' : ''}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="rounded-[14px] border border-amber/25 bg-[#FEF6E9] px-4 py-4 sm:px-[18px]">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber text-navy"
          >
            <UtensilsCrossed className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-soft">Votre formule</p>
            <p className="mt-0.5 font-display text-[17px] font-bold leading-snug text-navy">
              {offre ? offre.name : 'Aucune formule choisie'}
            </p>
            {detail && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-mid">{detail}</p>}
          </div>
          <button
            type="button"
            onClick={formule.onChanger}
            className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[rgba(31,42,55,0.16)] bg-paper px-2.5 text-[13px] font-semibold text-navy transition-colors hover:border-navy sm:px-3.5"
          >
            <Pencil className="h-[15px] w-[15px]" aria-hidden />
            {/* Sur téléphone, le crayon seul : le nom de la formule garde la place. */}
            <span className="sr-only sm:not-sr-only">{offre ? 'Changer' : 'Choisir'}</span>
            {offre && <span className="sr-only"> la formule ou les plats</span>}
          </button>
        </div>
        {/* Les plats sous l'en-tête : sur téléphone, toute la largeur ; ailleurs, alignés sur le texte. */}
        {plats.length > 0 && (
          <ul className="mt-3 flex sm:pl-[58px] flex-wrap gap-1.5">
            {plats.map((p) => (
              <li
                key={p.id}
                className="rounded-full border border-amber/30 bg-paper px-2.5 py-1 text-xs font-medium text-navy"
              >
                {p.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {formule.horsFormule && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-soft/60 px-4 py-2.5 text-xs leading-relaxed text-navy">
          <UtensilsCrossed className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-ink" aria-hidden />
          {formule.horsFormule}
        </p>
      )}
    </div>
  )
}

/**
 * Qui fait les courses : deux options, plutôt qu'un interrupteur dont on
 * devine mal l'état. C'est le `shoppingByClient` de l'API, dit à l'endroit.
 */
function ChoixCourses({
  prenom,
  forfait,
  parMoi,
  onChange,
}: {
  prenom: string
  forfait: number
  parMoi: boolean
  onChange: (parMoi: boolean) => void
}) {
  const nom = useId()
  const options = [
    {
      parMoi: false,
      Icon: ShoppingBasket,
      titre: `${prenom} les fait`,
      detail:
        forfait > 0
          ? `Forfait de ${offerEuros(forfait)}. Les ingrédients sont payés à part, au ticket, sans marge.`
          : 'Offertes avec cette formule. Les ingrédients sont payés à part, au ticket, sans marge.',
    },
    {
      parMoi: true,
      Icon: ListChecks,
      titre: 'Je les fais moi-même',
      detail: 'Pas de forfait. Vous recevez la liste avant la session.',
    },
  ]

  return (
    <fieldset className="mt-5">
      <legend className="mb-2.5 text-[13px] font-semibold text-navy">Les courses</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
        {options.map((o) => {
          const choisi = o.parMoi === parMoi
          return (
            <label
              key={String(o.parMoi)}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-4 py-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy',
                choisi
                  ? 'border-navy bg-[#FEF6E9] shadow-[inset_0_0_0_1px_theme(colors.navy.DEFAULT)]'
                  : 'border-[rgba(31,42,55,0.14)] bg-paper hover:border-[rgba(31,42,55,0.3)]',
              )}
            >
              <input
                type="radio"
                name={nom}
                checked={choisi}
                onChange={() => onChange(o.parMoi)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
                  choisi ? 'bg-navy text-white' : 'bg-cream-soft text-navy',
                )}
              >
                <o.Icon className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug text-navy">
                  {o.titre}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                  {o.detail}
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  'mt-px h-[18px] w-[18px] shrink-0 rounded-full',
                  choisi
                    ? 'border-[5px] border-amber'
                    : 'border-[1.5px] border-[rgba(31,42,55,0.3)]',
                )}
              />
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * Sur téléphone : le total et le bouton restent sous le pouce, juste au-dessus
 * de la navigation de l'espace. « Voir le détail » déplie le récapitulatif.
 */
function BarreTotal({
  total,
  recap,
  cta,
}: {
  total: { apresCredit: string | null; avant: string | null; quand: string | null }
  recap: ReactNode
  cta: ReactNode
}) {
  const [ouvert, setOuvert] = useState(false)
  const panneau = useId()
  const principal = total.apresCredit ?? total.avant
  const sousLigne = [
    total.apresCredit && total.avant ? `${total.avant} avant déduction` : null,
    total.quand,
  ].filter((m): m is string => !!m)

  return (
    <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-4 border-t border-[rgba(31,42,55,0.1)] bg-paper px-4 pb-4 pt-3 shadow-[0_-8px_24px_-16px_rgba(31,42,55,0.3)] sm:-mx-6 sm:px-6 lg:hidden">
      {ouvert && (
        <div id={panneau} className="-mx-1 mb-3 max-h-[55vh] overflow-y-auto">
          {recap}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        aria-controls={ouvert ? panneau : undefined}
        className="flex w-full items-center justify-between gap-3 pb-2.5 text-left"
      >
        <span className="min-w-0">
          {principal ? (
            <>
              <span className="font-display text-xl font-bold tabular-nums text-amber-prix">
                {principal}
              </span>
              {total.apresCredit && (
                <span className="ml-1.5 text-xs font-semibold text-navy">après crédit d’impôt</span>
              )}
            </>
          ) : (
            <span className="text-sm font-semibold text-navy">Votre réservation</span>
          )}
          {/* Chaque morceau reste entier : la ligne se coupe entre eux, jamais dans « 9 h – 12 h ». */}
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">
            {sousLigne.length > 0
              ? sousLigne.map((morceau, i) => (
                  <span key={morceau}>
                    {i > 0 && ' · '}
                    <span className="whitespace-nowrap">{morceau}</span>
                  </span>
                ))
              : 'Choisissez un jour et un créneau'}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-ink">
          {ouvert ? 'Masquer' : 'Voir le détail'}
          <ChevronUp
            className={cn('h-4 w-4 transition-transform', ouvert && 'rotate-180')}
            aria-hidden
          />
        </span>
      </button>
      {cta}
    </div>
  )
}
