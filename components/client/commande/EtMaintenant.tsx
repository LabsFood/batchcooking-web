'use client'

import Link from 'next/link'
import { ArrowRight, CalendarPlus, Check, MessageCircle, RotateCw, X } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { BookingReview } from '@/components/reviews/BookingReview'
import { apiMessage } from '@/lib/api/messages'
import {
  bookingCardUrls,
  useOuvrirAgenda,
  useStartBookingCard,
  type Booking,
} from '@/lib/api/bookings'
import { appareil } from '@/lib/appareil'
import { lienAndroid, lienGoogle, lienOutlook } from '@/lib/client/agenda'
import { cn } from '@/lib/utils'
import { estArretee, etapesSession, refaireHref, type Etape } from './suite'

/**
 * « Et maintenant ? » (piste B, MajorD, 06/12) : la suite de la session en
 * quelques phrases, l'étape en cours surlignée en ambré. Au pied, l'agenda et
 * la messagerie.
 *
 * Une session annulée ou en litige n'a plus de suite : la carte le dit, sans
 * étapes.
 */
export function EtMaintenant({ booking: b }: { booking: Booking }) {
  const toast = useToast()
  const agenda = useOuvrirAgenda()
  const carte = useStartBookingCard()
  const arretee = estArretee(b)
  const nonEnvoyee = b.status === 'cancelled' && !!b.request?.neverSent
  const refaire = nonEnvoyee ? refaireHref(b) : null
  const etapes = arretee ? [] : etapesSession(b)
  const enCours = etapes.some((e) => e.etat === 'encours')
  const chef = b.chef?.displayName ?? null
  const terminee = b.status === 'completed' || b.status === 'delivered'

  return (
    <section className="card-shell rounded-2xl p-5 sm:px-[26px] sm:py-6">
      <h2 className="font-display text-xl font-bold text-navy">
        {enCours ? 'Et maintenant ?' : 'Le suivi de la session'}
      </h2>

      {nonEnvoyee ? (
        <>
          <p className="mt-3 text-sm leading-relaxed text-ink-mid">
            {chef ?? 'Votre batch cooker'} n’a pas reçu cette demande et le créneau a été libéré.
            {refaire && ' Vous pouvez la refaire avec le même batch cooker et les mêmes plats.'}
          </p>
          {refaire && (
            <Link href={refaire} className="btn btn-amber mt-3">
              Refaire ma demande
              <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
            </Link>
          )}
        </>
      ) : arretee ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--bad-ink)]">
          {b.status === 'disputed'
            ? 'Cette session fait l’objet d’un litige. Notre équipe vous répond par la messagerie.'
            : 'Cette session a été annulée.'}
        </p>
      ) : (
        <ol className="mt-3.5 space-y-1">
          {etapes.map((e, i) => (
            <li
              key={e.cle}
              aria-current={e.etat === 'encours' ? 'step' : undefined}
              className={cn(
                'flex items-start gap-3.5 rounded-[14px] border px-3.5 py-3',
                e.etat === 'encours'
                  ? 'border-amber/30 bg-[#FEF6E9]'
                  : e.etat === 'stop'
                    ? 'border-[var(--bad-ink)]/20 bg-[var(--bad-soft)]'
                    : 'border-transparent',
              )}
            >
              <Pastille etape={e} numero={i + 1} />
              <span className="min-w-0 pt-[5px]">
                <span className="block text-sm font-semibold leading-snug text-navy">
                  {e.titre}
                  <span className="sr-only">{ETAT_LU[e.etat]}</span>
                </span>
                {e.texte && (
                  <span className="mt-[3px] block text-[13px] leading-relaxed text-ink-mid">
                    {e.texte}
                  </span>
                )}
                {e.action === 'carte' && (
                  <button
                    type="button"
                    onClick={() =>
                      carte.mutate(
                        { id: b.id, ...bookingCardUrls(b.id) },
                        { onSuccess: ({ url }) => (window.location.href = url) },
                      )
                    }
                    disabled={carte.isPending}
                    className="btn btn-amber mt-3"
                  >
                    {carte.isPending ? 'Ouverture…' : (e.bouton ?? 'Enregistrer ma carte')}
                    <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}

      {carte.isError && (
        <p role="alert" className="mt-2 text-sm text-[var(--bad-ink)]">
          {apiMessage(carte.error, 'La page carte n’a pas pu s’ouvrir.')}
        </p>
      )}

      {/* Avis clients : une prestation réalisée se note, une fois, dans les 30 jours. */}
      {terminee && <BookingReview bookingId={b.id} />}

      <div className="mt-[18px] flex flex-wrap gap-2 border-t border-[rgba(31,42,55,0.08)] pt-[18px]">
        {b.startsAt && !arretee && !terminee && (
          <button
            type="button"
            onClick={() => {
              if (appareil() === 'android') {
                window.location.href = lienAndroid(b)
                return
              }
              agenda.mutate(b.id, {
                onError: (e) => toast.error('Le calendrier n’a pas pu s’ouvrir', apiMessage(e)),
              })
            }}
            disabled={agenda.isPending}
            className={BOUTON}
          >
            {agenda.isPending ? (
              <RotateCw className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
            ) : (
              <CalendarPlus className="h-4 w-4" aria-hidden />
            )}
            Ajouter à mon agenda
          </button>
        )}
        <Link href={`/espace-client/messages?booking=${b.id}`} className={BOUTON}>
          <MessageCircle className="h-4 w-4" aria-hidden />
          {chef ? `Écrire à ${chef}` : 'Écrire à votre batch cooker'}
        </Link>
        {/* Un navigateur ne dit pas si un calendrier s'est ouvert : on propose la suite. */}
        {(agenda.isSuccess || agenda.isError) && appareil() === 'ordinateur' && (
          <p role="status" className="w-full text-[13px] leading-relaxed text-ink-mid">
            Votre calendrier ne s’est pas ouvert ?{' '}
            <a href={lienGoogle(b)} target="_blank" rel="noopener noreferrer" className={LIEN}>
              Google Agenda
            </a>{' '}
            ou{' '}
            <a href={lienOutlook(b)} target="_blank" rel="noopener noreferrer" className={LIEN}>
              Outlook
            </a>
          </p>
        )}
      </div>
    </section>
  )
}

const BOUTON =
  'inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-[rgba(31,42,55,0.16)] bg-paper px-3.5 text-[13px] font-semibold text-navy transition-colors hover:border-navy disabled:cursor-wait disabled:opacity-60'

const LIEN = 'font-semibold text-amber-ink underline underline-offset-2 hover:text-navy'

const ETAT_LU: Record<Etape['etat'], string> = {
  fait: ' (fait)',
  encours: ' (en cours)',
  avenir: ' (à venir)',
  stop: ' (arrêtée)',
}

function Pastille({ etape, numero }: { etape: Etape; numero: number }) {
  const base = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full'
  if (etape.etat === 'fait')
    return (
      <span aria-hidden className={cn(base, 'bg-mint-ink text-white')}>
        <Check className="h-[15px] w-[15px]" strokeWidth={3} />
      </span>
    )
  if (etape.etat === 'stop')
    return (
      <span aria-hidden className={cn(base, 'bg-[var(--bad-ink)] text-white')}>
        <X className="h-[15px] w-[15px]" strokeWidth={3} />
      </span>
    )
  if (etape.etat === 'encours')
    return <span aria-hidden className={cn(base, 'border-[6px] border-amber bg-paper')} />
  return (
    <span
      aria-hidden
      className={cn(
        base,
        'border-[1.5px] border-[rgba(31,42,55,0.2)] text-xs font-bold text-ink-soft',
      )}
    >
      {numero}
    </span>
  )
}
