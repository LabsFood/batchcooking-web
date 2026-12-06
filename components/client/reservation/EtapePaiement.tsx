'use client'

import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import { ContractBoxes, type Ticks } from '@/components/client/ContractBoxes'
import type { ContractGap, ContractTerms } from '@/lib/api/contract'
import type { RequestPaymentMethod } from '@/lib/api/bookings'
import { ApresCommande } from './ApresCommande'
import { MoyensPaiement } from './MoyensPaiement'

/**
 * La dernière étape : vérifier, puis réserver (maquette « piste A », MajorD,
 * 06/12). À gauche, ce qui demande une décision, dans l'ordre où on la prend :
 * l'alerte allergènes s'il y en a une, le moyen de paiement, les accords, puis
 * le bouton. À droite, le récapitulatif et ce qui se passe ensuite.
 *
 * Aucune logique ici : la page garde l'état et l'appel à l'API.
 */
export function EtapePaiement({
  chefName,
  alerte,
  declaration,
  paiement,
  accords,
  erreur,
  bouton,
  onReserver,
  onRetour,
  recap,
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
}) {
  const coches = accords ? accords.cases.filter((g) => accords.ticks[g]).length : 0

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-8">
        {(alerte || declaration) && (
          <div className="space-y-4">
            {alerte}
            {declaration}
          </div>
        )}

        <Partie numero={1} titre="Comment paierez-vous ?" precision="après la session">
          <MoyensPaiement {...paiement} />
        </Partie>

        {accords && (
          <Partie
            numero={2}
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

        <div className="space-y-3">
          {erreur && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-amber-soft/70 px-4 py-3 text-[13px] leading-relaxed text-navy"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-deep" aria-hidden />
              {erreur}
            </p>
          )}
          <button
            type="button"
            onClick={onReserver}
            disabled={bouton.desactive}
            className="btn btn-primary w-full justify-center disabled:opacity-60"
          >
            {bouton.enCours
              ? 'Enregistrement…'
              : (bouton.manque ?? 'Commander avec obligation de paiement')}
            {!bouton.enCours && !bouton.manque && <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={onRetour}
            className="mx-auto flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-mid hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Modifier la date, l’adresse ou les plats
          </button>
        </div>
      </div>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        {recap}
        <ApresCommande chefName={chefName} />
      </div>
    </div>
  )
}

/** Une décision de l'étape : un numéro, un titre, une précision à droite. */
function Partie({
  numero,
  titre,
  precision,
  children,
}: {
  numero: number
  titre: string
  precision?: string
  children: ReactNode
}) {
  return (
    <section>
      <h3 className="mb-4 flex items-center gap-3">
        <span
          aria-hidden
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white"
        >
          {numero}
        </span>
        <span className="font-display text-lg font-bold leading-snug text-navy">{titre}</span>
        {precision && <span className="ml-auto whitespace-nowrap text-xs font-medium tabular-nums text-ink-soft">{precision}</span>}
      </h3>
      {children}
    </section>
  )
}
