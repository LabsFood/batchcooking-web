import { euros } from '@/lib/api/bookings'

/** HT, taux de TVA et TTC des frais d'annulation : le taux vient de l'API, jamais d'ici. */
export function MontantFrais({
  htCents,
  vatCents,
  ttcCents,
  vatRateBps,
}: {
  htCents: number
  vatCents: number
  ttcCents: number
  vatRateBps: number | null
}) {
  const taux =
    vatRateBps != null
      ? `${(vatRateBps / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`
      : null
  return (
    <dl className="mt-2 text-[13px] tabular-nums">
      <div className="flex justify-between py-0.5 text-ink-mid">
        <dt>Prix HT</dt>
        <dd>{euros(htCents)}</dd>
      </div>
      {taux && (
        <div className="flex justify-between py-0.5 text-ink-mid">
          <dt>TVA à {taux}</dt>
          <dd>{euros(vatCents)}</dd>
        </div>
      )}
      <div className="mt-1.5 flex justify-between border-t border-[rgba(154,91,0,0.2)] pt-1.5 text-sm font-bold text-navy">
        <dt>Total TTC</dt>
        <dd>{euros(ttcCents)}</dd>
      </div>
    </dl>
  )
}
