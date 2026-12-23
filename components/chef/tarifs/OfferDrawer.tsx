'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { AlertCircle, Loader2, X } from 'lucide-react'
import type { PricingRules } from '@/lib/api/bookings'
import { offerError, offerEuros, type ServiceOfferInput } from '@/lib/api/service-offers'
import { Interrupteur } from './champs'
import { montantsOffre } from './calculs'
import { eurosExacts, tauxDit } from '@/lib/chef/argent'
import { OfferFields } from './OfferFields'

/**
 * Le panneau d'une offre : il glisse depuis la droite (plein écran sur
 * téléphone), la liste reste en place derrière. En tête, les trois chiffres qui
 * suivent la saisie ; en pied, toujours visibles, la mise en ligne et
 * l'enregistrement.
 */
export function OfferDrawer({
  open,
  isNew,
  value,
  onChange,
  rules,
  pending,
  onClose,
  onSubmit,
  onDelete,
}: {
  open: boolean
  isNew: boolean
  value: ServiceOfferInput
  onChange: (v: ServiceOfferInput) => void
  rules: PricingRules | undefined
  pending: boolean
  onClose: () => void
  onSubmit: () => void
  /** Absent pour une offre neuve : rien à supprimer. */
  onDelete?: () => void
}) {
  const erreur = offerError({
    ...value,
    shoppingFeeCents: value.shoppingIncluded ? (value.shoppingFeeCents ?? 0) : 0,
  })
  const m = montantsOffre(value, rules)

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        {/* Mise en scène : derrière le panneau, on assombrit. Fondu de 180 ms. */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-navy/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:[animation-duration:120ms] motion-reduce:animate-none" />
        {/* slow-out : le panneau glisse depuis la droite, 120 ms à la sortie. */}
        <Dialog.Content
          aria-describedby="offre-montants"
          className="fixed right-0 top-0 z-50 flex h-full w-full flex-col bg-cream shadow-[0_0_80px_-20px_rgba(31,42,55,0.55)] sm:max-w-[620px] data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=closed]:[animation-duration:120ms] motion-reduce:animate-none"
        >
          <header className="border-b border-[rgba(31,42,55,0.08)] bg-paper px-5 pb-4 pt-5 sm:px-7">
            <div className="flex items-start justify-between gap-4">
              <Dialog.Title className="min-w-0 truncate pt-1 font-display text-2xl font-bold leading-tight text-navy">
                {value.name.trim() || (isNew ? 'Nouvelle offre' : 'Offre sans nom')}
              </Dialog.Title>
              <Dialog.Close
                aria-label="Fermer sans enregistrer"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[rgba(31,42,55,0.14)] text-navy transition-colors hover:bg-cream-soft"
              >
                <X className="h-4 w-4" aria-hidden />
              </Dialog.Close>
            </div>

            <dl
              id="offre-montants"
              aria-live="polite"
              className="mt-4 grid grid-cols-3 overflow-hidden rounded-2xl bg-navy text-white"
            >
              <Chiffre label="Le client paie, TTC" valeur={offerEuros(m.total)} />
              <Chiffre
                label="Après crédit d’impôt"
                valeur={m.apresCredit != null ? offerEuros(m.apresCredit) : '…'}
                ton="text-amber"
              />
              <Chiffre
                label="Vous encaissez"
                valeur={m.prix ? eurosExacts(m.prix.netCents) : '…'}
                ton="text-mint"
              />
            </dl>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {m.prix
                ? `${eurosExacts(m.prix.htCents)} HT · TVA ${tauxDit(m.prix.vatRateBps)} ${eurosExacts(m.prix.vatCents)} · part Lab’s Food −${eurosExacts(m.prix.partCents)}, forfait courses compris.`
                : 'TVA, part Lab’s Food et crédit d’impôt en cours de chargement.'}
            </p>
          </header>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            <OfferFields value={value} onChange={onChange} rules={rules} />
          </div>

          <footer className="border-t border-[rgba(31,42,55,0.08)] bg-paper px-5 py-4 sm:px-7">
            {erreur && (
              <p role="alert" className="mb-3 flex items-start gap-2 text-xs leading-relaxed text-amber-ink">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden />
                {erreur}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
              <span className="flex items-center gap-2.5 text-[13px] font-semibold text-navy">
                <Interrupteur
                  on={value.active ?? true}
                  onChange={(on) => onChange({ ...value, active: on })}
                  label="Proposer cette offre aux clients"
                />
                <span aria-hidden className={value.active ?? true ? 'text-mint-ink' : 'text-ink-soft'}>
                  {value.active ?? true ? 'Proposée aux clients' : 'Hors ligne'}
                </span>
              </span>
              <div className="ml-auto flex items-center gap-2">
                {onDelete && (
                  <button
                    type="button"
                    onClick={onDelete}
                    className="btn text-xs text-ink-soft hover:text-red-700"
                  >
                    Supprimer
                  </button>
                )}
                <Dialog.Close className="btn btn-outline text-xs">Annuler</Dialog.Close>
                <button
                  type="button"
                  onClick={onSubmit}
                  disabled={Boolean(erreur) || pending}
                  className="btn btn-primary text-xs disabled:opacity-55"
                >
                  {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  Enregistrer
                </button>
              </div>
            </div>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Chiffre({ label, valeur, ton = 'text-white' }: { label: string; valeur: string; ton?: string }) {
  return (
    <div className="px-3 py-3 sm:px-4 [&+&]:border-l [&+&]:border-white/10">
      <dt className="text-xs font-semibold leading-tight text-white/65">
        {label}
      </dt>
      <dd className={`mt-1.5 font-display text-lg font-bold tabular-nums sm:text-[22px] ${ton}`}>{valeur}</dd>
    </div>
  )
}
