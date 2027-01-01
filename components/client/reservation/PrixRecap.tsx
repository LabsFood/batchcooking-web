import { pourcent, reductionLabel, type CheckoutPrice } from '@/lib/api/codes'
import type { RequestPaymentMethod } from '@/lib/api/bookings'
import { offerEuros, platsLabel, type OfferPrice } from '@/lib/api/service-offers'
import { aPayer } from '@/lib/client/a-payer'

/** Avec `POST /me/checkout/price`, le code, la carte cadeau et la TVA ; sans, la formule seule. */
export type PrixResa = OfferPrice & Partial<Omit<CheckoutPrice, keyof OfferPrice>>

/** Ce qui se paie avec le moyen choisi. `sansCredit` : à Monaco, il n'y a pas de crédit d'impôt. */
export const aPayerResa = (
  prix: PrixResa,
  moyen: RequestPaymentMethod | undefined,
  sansCredit = false,
) =>
  aPayer({
    resteCents: prix.toPayCents ?? prix.amountTtc,
    creditCents: sansCredit ? 0 : (prix.taxCreditCents ?? prix.amountTtc - prix.amountAfterTax),
    moyen,
  })

const COMMENT: Record<RequestPaymentMethod, string> = {
  cb: 'par carte, après la session',
  cesu: 'en CESU, après la session',
  avance_immediate: 'prélevé par l’URSSAF',
}

/**
 * Le bas du récapitulatif : de la formule à ce que le client paie (MajorD, 23/12).
 *
 * La moitié n'est annoncée comme prix qu'avec l'avance immédiate. Par carte ou en CESU,
 * le client paie tout ; le crédit d'impôt a son encadré, avec le moment où il revient.
 */
export function PrixRecap({
  prix,
  supplementPersonnes,
  extraMeals,
  moyen,
  sansCredit,
}: {
  prix: PrixResa
  supplementPersonnes: number
  extraMeals: number
  moyen?: RequestPaymentMethod
  sansCredit?: boolean
}) {
  const total = prix.totalTtcCents ?? prix.amountTtc
  const { cents, avantCents, creditPlusTardCents } = aPayerResa(prix, moyen, sansCredit)
  const carte = prix.giftCents ?? 0

  return (
    <>
      <Row label="Formule" value={offerEuros(prix.priceCents)} />
      {prix.extraPersonsCents > 0 && (
        <Row
          label={`+ ${supplementPersonnes} personne${supplementPersonnes > 1 ? 's' : ''}`}
          value={offerEuros(prix.extraPersonsCents)}
        />
      )}
      {prix.extraMealsCents > 0 && (
        <Row label={`+ ${platsLabel(extraMeals)}`} value={offerEuros(prix.extraMealsCents)} />
      )}
      {/* CGV 10 : le forfait est le temps du batch cooker, il ouvre droit au crédit d'impôt. */}
      {prix.shoppingFeeCents > 0 && (
        <Row label="Forfait courses" value={offerEuros(prix.shoppingFeeCents)} />
      )}
      {prix.reduction && (
        <Row
          label={reductionLabel(prix.reduction)}
          value={`− ${offerEuros(prix.reduction.amountCents)}`}
          tone="text-amber"
        />
      )}
      <Row label="Total TTC" value={offerEuros(total)} />
      {prix.vatRateBps != null && prix.vatCents != null && prix.totalHtCents != null && (
        <div className="flex items-center justify-between gap-3 text-xs leading-[1.7] text-white/75">
          <span>
            dont TVA {pourcent(prix.vatRateBps)} (HT {offerEuros(prix.totalHtCents)})
          </span>
          <span className="tabular-nums">{offerEuros(prix.vatCents)}</span>
        </div>
      )}
      {carte > 0 && (
        <Row label="Carte cadeau" value={`− ${offerEuros(carte)}`} tone="text-amber" />
      )}
      {avantCents != null && (
        <>
          {carte > 0 && <Row label="Reste après la carte cadeau" value={offerEuros(avantCents)} />}
          <Row
            label="Avance immédiate de 50 %"
            value={`− ${offerEuros(avantCents - cents)}`}
            tone="text-mint-deep"
          />
        </>
      )}
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-white/10 pt-3.5">
        <span>
          <span className="block text-[13px] font-semibold">Ce que vous payez</span>
          <span className="mt-0.5 block text-xs text-white/85">
            {cents === 0 && carte > 0
              ? 'votre carte cadeau couvre tout'
              : moyen
                ? COMMENT[moyen]
                : 'après la session'}
          </span>
        </span>
        <span className="font-display text-[34px] font-bold leading-none tabular-nums text-amber">
          {offerEuros(cents)}
        </span>
      </div>
      {creditPlusTardCents > 0 && (
        <div className="mt-3.5 rounded-xl bg-white/10 px-3.5 py-3 text-[13px] leading-relaxed">
          <span className="flex justify-between gap-3 font-semibold text-mint-deep">
            <span>Crédit d’impôt</span>
            <span className="tabular-nums">
              {moyen === 'cesu' ? 'jusqu’à ' : ''}
              {offerEuros(creditPlusTardCents)}
            </span>
          </span>
          <span className="mt-0.5 block text-xs text-white/85">
            {moyen === 'cesu'
              ? 'Rendu par les impôts après votre déclaration de revenus, sauf sur la part de vos CESU payée par votre employeur.'
              : 'Rendu par les impôts après votre déclaration de revenus.'}
          </span>
        </div>
      )}
    </>
  )
}

export function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[13px] leading-[1.9]">
      <span className="text-white/90">{label}</span>
      <span className={`whitespace-nowrap font-semibold tabular-nums ${tone ?? 'text-white'}`}>
        {value}
      </span>
    </div>
  )
}
