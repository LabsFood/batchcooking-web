'use client'

import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import { ContractBoxes, type Ticks } from '@/components/client/ContractBoxes'
import type { ContractGap, ContractTerms } from '@/lib/api/contract'
import type { RequestPaymentMethod } from '@/lib/api/bookings'
import { CodeEtCarte } from './CodeEtCarte'
import type { CodesResa } from './codes-resa'
import { ApresCommande } from './ApresCommande'
import { BarreTotal, type TotalResa } from './BarreTotal'
import { MoyensPaiement } from './MoyensPaiement'
import { Partie } from './Etapes'

/**
 * La dernière étape : vérifier, puis réserver (maquette revue avec MajorD le
 * 06/12, mise en page de « Quand et où ? »). À gauche, une carte avec ce qui
 * demande une décision, dans l'ordre où on la prend : l'alerte allergènes s'il
 * y en a une, le moyen de paiement, le code ou la carte cadeau, les accords, puis le bouton. À droite, le
 * récapitulatif et ce qui se passe ensuite, visibles en défilant. Sur
 * téléphone, le récapitulatif se replie dans la barre du total, avec le bouton.
 *
 * Aucune logique ici : la page garde l'état et l'appel à l'API.
 */
export function EtapePaiement({
  chefName,
  alerte,
  declaration,
  paiement,
  codes,
  accords,
  erreur,
  bouton,
  onReserver,
  onRetour,
  recap,
  total,
}: {
  chefName: string | null
  /** L'alerte allergènes, déjà construite : `null` s'il n'y en a pas. */
  alerte: ReactNode
  /** La déclaration d'allergies, quand elle manque encore. */
  declaration: ReactNode
  paiement: {
    chargement: boolean
    reservable: boolean
    offerts: RequestPaymentMethod[]
    moyen: RequestPaymentMethod
    onChange: (m: RequestPaymentMethod) => void
    aMonaco: boolean
  }
  codes: CodesResa
  accords: {
    terms: ContractTerms
    cases: ContractGap[]
    ticks: Ticks
    onChange: (t: Ticks) => void
    manquantes: ContractGap[]
  } | null
  erreur: string | null
  bouton: {
    desactive: boolean
    enCours: boolean
    /** Ce qui manque encore, dit sur le bouton : un bouton gris sans raison est une impasse. */
    manque: string | null
  }
  onReserver: () => void
  onRetour: () => void
  recap: ReactNode
  total: TotalResa
}) {
  // Sans champ de saisie, la partie ne reste que pour ce que le client a déjà : on doit
  // toujours pouvoir retirer ou remettre ce qui change le prix.
  const titreCodes =
    codes.champ ??
    (codes.prix?.reduction || codes.aRemettre.reduction
      ? 'Votre réduction'
      : codes.prix?.giftCards.length || codes.aRemettre.carteCents
        ? 'Votre carte cadeau'
        : null)
  const coches = accords ? accords.cases.filter((g) => accords.ticks[g]).length : 0

  const cta = (
    <button
      type="button"
      onClick={onReserver}
      disabled={bouton.desactive}
      className="btn btn-primary min-h-[3.25rem] w-full justify-center text-[15px] disabled:opacity-60"
    >
      {bouton.enCours
        ? 'Enregistrement…'
        : (bouton.manque ?? 'Commander avec obligation de paiement')}
      {!bouton.enCours && !bouton.manque && (
        <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
      )}
    </button>
  )

  return (
    <div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="min-w-0">
          <div className="card-shell rounded-2xl p-4 sm:p-6 lg:px-7 lg:py-6">
            {(alerte || declaration) && (
              <div className="mb-6 space-y-4">
                {alerte}
                {declaration}
              </div>
            )}

            <div className="[&>section+section]:mt-6 [&>section+section]:border-t [&>section+section]:border-[rgba(31,42,55,0.07)] [&>section+section]:pt-6">
              <Partie numero={1} titre="Comment paierez-vous ?" precision="après la session">
                <MoyensPaiement {...paiement} />
              </Partie>

              {titreCodes && (
                <Partie
                  numero={2}
                  titre={titreCodes}
                  precision={codes.champ ? 'facultatif' : undefined}
                >
                  <CodeEtCarte codes={codes} />
                </Partie>
              )}

              {accords && (
                <Partie
                  numero={titreCodes ? 3 : 2}
                  titre="Vos accords"
                  precision={`${coches} sur ${accords.cases.length}`}
                >
                  <div className="-mx-3">
                    <ContractBoxes
                      terms={accords.terms}
                      gaps={accords.cases}
                      ticks={accords.ticks}
                      onChange={accords.onChange}
                      missing={accords.manquantes}
                      presentation="liste"
                    />
                  </div>
                </Partie>
              )}
            </div>

            {erreur && (
              <p
                role="alert"
                className="mt-6 flex items-start gap-2 rounded-2xl bg-amber-soft/70 px-4 py-3 text-[13px] leading-relaxed text-navy"
              >
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-deep" aria-hidden />
                {erreur}
              </p>
            )}

            <div className="mt-7 hidden lg:block">{cta}</div>
          </div>

          <button
            type="button"
            onClick={onRetour}
            className="mx-auto mt-3 flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-mid hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Modifier la date, l’adresse ou les plats
          </button>

          {/* Sur téléphone, ce qui se passe ensuite vient sous la carte. */}
          <div className="mt-3 lg:hidden">
            <ApresCommande chefName={chefName} />
          </div>
        </div>

        <div className="hidden space-y-4 lg:sticky lg:top-24 lg:block lg:self-start">
          {recap}
          <ApresCommande chefName={chefName} />
        </div>
      </div>

      <BarreTotal total={total} recap={recap} cta={cta} />
    </div>
  )
}
