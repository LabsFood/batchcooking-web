'use client'

import { useRouter } from 'next/navigation'
import { ArgentEnSecurite } from '@/components/shared/ArgentEnSecurite'
import { moneyCents, useMyBankPayouts, type BankPayout } from '@/lib/api/chef-money'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   « Vers votre banque » (A23, MajorD, 08/12) : les virements que Stripe fait du
   compte de versement vers la banque du batch cooker, avec leur date d'arrivée.

   Lus chez Stripe à chaque visite, jamais stockés. Sans compte Stripe, ou si
   l'API ne sait pas les lire, le bloc ne s'affiche pas. Un virement refusé par
   la banque est dit au format commun (ArgentEnSecurite) : l'argent reste sur
   le compte Stripe, qui le renvoie une fois le compte corrigé.
   ───────────────────────────────────────────────────────────────────────────── */

const dateLongue = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })

function Etat({ p }: { p: BankPayout }) {
  const enRoute = p.status === 'pending' || p.status === 'in_transit'
  const texte = enRoute
    ? `En route · arrive le ${dateCourte(p.arrivalDate)}`
    : p.status === 'paid'
      ? `Arrivé le ${dateCourte(p.arrivalDate)}`
      : p.status === 'failed'
        ? 'Refusé par la banque'
        : 'Annulé'
  return (
    <span
      className={cn(
        'whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
        enRoute && 'bg-[var(--warn-soft)] text-amber-ink',
        p.status === 'paid' && 'bg-mint text-mint-ink',
        (p.status === 'failed' || p.status === 'canceled') && 'bg-cream-deep text-ink-mid',
      )}
    >
      {texte}
    </span>
  )
}

export function VersBanque() {
  const router = useRouter()
  const query = useMyBankPayouts()
  if (!query.data?.available || query.data.payouts.length === 0) return null
  const virements = query.data.payouts.slice(0, 5)
  // Un refus ancien, suivi d'un virement passé, est réglé : seul le dernier compte.
  const dernier = query.data.payouts.find((p) => p.status !== 'canceled')
  const refuse = dernier?.status === 'failed' ? dernier : null

  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-2xl border border-[rgba(31,42,55,0.08)] bg-cream px-4 py-3">
        <p className="text-[13.5px] font-bold text-navy">Vers votre banque</p>
        <ul>
          {virements.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(31,42,55,0.06)] py-2 text-[13px] text-ink-mid first:border-t-0"
            >
              <span>
                <span className="mr-2.5 font-display text-[15px] font-bold tabular-nums text-navy">
                  {moneyCents(p.amountCents)}
                </span>
                parti le {dateLongue(p.createdAt)}
              </span>
              <Etat p={p} />
            </li>
          ))}
        </ul>
      </div>

      {refuse && (
        <ArgentEnSecurite
          espace="chef"
          rassure={`Votre argent est en sécurité : les ${moneyCents(refuse.amountCents)} restent sur votre compte Stripe.`}
          raison={`Votre banque a refusé le virement du ${dateLongue(refuse.createdAt)}, le plus souvent à cause d’un IBAN inexact ou d’un compte clos. Corrigez votre compte de versement : Stripe le renvoie tout seul.`}
          actions={[
            {
              label: 'Vérifier mon compte de versement',
              onClick: () => router.push('/espace-chef/remuneration'),
            },
          ]}
        />
      )}
    </div>
  )
}
