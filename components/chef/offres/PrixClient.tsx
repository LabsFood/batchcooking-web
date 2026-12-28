import type { ReactNode } from 'react'
import { Decomposition } from '@/components/chef/argent/Decomposition'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { eurosDits, type PrixDetaille } from '@/lib/chef/argent'

/**
 * Le prix que le batch cooker fixe : ce que paie son client, TTC. Dessous, ce que ce prix
 * devient, au taux en vigueur lu depuis l'API.
 */
export function PrixClient({
  id,
  valeur,
  onChange,
  apercu,
  indisponible,
  children,
}: {
  id: string
  valeur: string
  onChange: (valeur: string) => void
  apercu: PrixDetaille | null
  /** Les taux n'ont pas pu être lus : l'API calculera à l'envoi. */
  indisponible?: boolean
  /** Un repère sous le calcul. */
  children?: ReactNode
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5">
        <label htmlFor={id} className="font-display text-lg font-bold text-navy">
          Prix payé par le client
        </label>
        <InfoPopover label="Comment se calcule ce que vous encaissez ?">
          Vous fixez le prix que paie votre client, TVA comprise. La TVA et la part de Lab’s Food
          en sont retirées : le reste est ce que vous encaissez.
        </InfoPopover>
      </div>
      <div className="relative w-full sm:max-w-[15rem]">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          className="input-base pr-20 font-display text-xl font-bold tabular-nums"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-mid"
        >
          € TTC
        </span>
      </div>
      {apercu ? (
        <Decomposition prix={apercu} className="mt-3" />
      ) : (
        <p className="mt-3 text-[13px] text-ink-mid">
          {indisponible
            ? 'Ce que vous encaissez sera calculé à l’envoi.'
            : 'Saisissez votre prix pour voir ce que vous encaissez.'}
        </p>
      )}
      {children}
    </div>
  )
}

/** Ce que le client lira : son prix, et ce qu'il lui en reste après le crédit d'impôt. */
export function PrixLu({
  clientName,
  apercu,
}: {
  clientName: string
  apercu: (PrixDetaille & { apresCreditCents: number }) | null
}) {
  return (
    <div>
      <p className="text-[13px] text-white/70">Ce que paie {clientName}</p>
      {apercu ? (
        <>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-white">
            {eurosDits(apercu.ttcCents)}{' '}
            <span className="font-sans text-sm font-semibold text-white/70">TTC</span>
          </p>
          <p className="mt-1 text-[13px] tabular-nums text-white/70">
            soit {eurosDits(apercu.apresCreditCents)} après crédit d’impôt
          </p>
        </>
      ) : (
        <p className="mt-1 text-[13px] text-white/70">Le prix s’affichera ici.</p>
      )}
    </div>
  )
}
