'use client'

import { CreditCard, Landmark, Lock, Ticket, type LucideIcon } from 'lucide-react'
import { PAYMENT_METHOD_LABEL, type RequestPaymentMethod } from '@/lib/api/bookings'

/** Le pictogramme de chaque moyen : la carte, l'URSSAF, le titre CESU. */
const ICONE: Record<RequestPaymentMethod, LucideIcon> = {
  cb: CreditCard,
  avance_immediate: Landmark,
  cesu: Ticket,
}

const DETAIL: Record<RequestPaymentMethod, string> = {
  // CGV 7.3 : une session à moins de 48 h est prélevée dès l'acceptation.
  cb: 'Prélevée à la fin de la session, ou dès que le batch cooker accepte si la session a lieu dans moins de 48 heures.',
  avance_immediate:
    'Vous ne payez que 50 % : l’URSSAF prélève votre part après la session. Un rattachement à ce batch cooker est demandé s’il n’existe pas.',
  cesu: 'Vous déclarez vos titres après la session ; sans déclaration sous 48 h, le reste est prélevé sur votre carte.',
}

/**
 * Le choix du moyen de paiement (CGV V1 5.1) : une tuile par moyen, avec son
 * pictogramme, une par ligne. Le moyen retenu prend le fond ambré et le point
 * orange de l'option de courses, à l'étape d'avant ; le bouton radio natif
 * reste dessous, pour le clavier et les lecteurs d'écran.
 */
export function MoyensPaiement({
  chargement,
  reservable,
  offerts,
  moyen,
  onChange,
  aMonaco,
}: {
  chargement: boolean
  reservable: boolean
  offerts: RequestPaymentMethod[]
  moyen: RequestPaymentMethod
  onChange: (m: RequestPaymentMethod) => void
  aMonaco: boolean
}) {
  if (chargement) {
    return (
      <div role="status" aria-busy="true" className="grid grid-cols-1 gap-2">
        <span className="sr-only">Chargement des moyens de paiement</span>
        {[0, 1].map((i) => (
          <div
            key={i}
            aria-hidden
            className="h-20 animate-pulse rounded-xl bg-cream-deep motion-reduce:animate-none"
          />
        ))}
      </div>
    )
  }

  if (!reservable) {
    return (
      <p className="text-sm leading-relaxed text-ink-mid">
        Ce batch cooker ne peut pas encore recevoir de paiement : réservation impossible pour le
        moment.
      </p>
    )
  }

  return (
    <fieldset>
      <legend className="sr-only">Comment paierez-vous ?</legend>
      <div className="grid grid-cols-1 gap-2">
        {offerts.map((m) => {
          const choisi = moyen === m
          const Icone = ICONE[m]
          return (
            <label
              key={m}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-4 py-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber-deep has-[:focus-visible]:ring-offset-2 ${
                choisi
                  ? 'border-navy bg-[#FEF6E9] shadow-[inset_0_0_0_1px_var(--navy)]'
                  : 'border-[var(--line-strong)] bg-paper hover:border-[rgba(31,42,55,0.32)]'
              }`}
            >
              <input
                type="radio"
                name="moyen"
                value={m}
                checked={choisi}
                onChange={() => onChange(m)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  choisi ? 'bg-navy text-white' : 'bg-cream-soft text-navy'
                }`}
              >
                <Icone className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-navy">
                  {PAYMENT_METHOD_LABEL[m]}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-mid">
                  {DETAIL[m]}
                </span>
              </span>
              <span
                aria-hidden
                className={`mt-px h-[18px] w-[18px] shrink-0 rounded-full transition-colors ${
                  choisi
                    ? 'border-[5px] border-amber'
                    : 'border-[1.5px] border-[rgba(31,42,55,0.3)]'
                }`}
              />
            </label>
          )
        })}
      </div>
      {aMonaco && (
        <p className="mt-3 text-sm leading-relaxed text-ink-mid">
          À Monaco, le paiement se fait par carte bancaire uniquement : l’avance immédiate et les
          titres CESU sont réservés à une adresse en France.
        </p>
      )}
      <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Une carte est enregistrée dans tous les cas (CGV, article 7.2) : elle sert aux courses, aux
        éventuels frais d’annulation, et de secours si l’URSSAF ou le CESU ne couvrent pas la
        session.
      </p>
    </fieldset>
  )
}
