'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { StarsInput, Stars } from './Stars'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { reviewDate, useBookingReview, useCreateReview } from '@/lib/api/reviews'

/**
 * L'avis du client sur une prestation réalisée, dans « Suivi de la session ».
 * Avant : la note (obligatoire) et un commentaire (facultatif). Après : l'avis
 * publié, qui ne se modifie plus. Rien quand la prestation n'a pas eu lieu, ni
 * après les 30 jours sans avis.
 */
export function BookingReview({ bookingId }: { bookingId: string }) {
  const state = useBookingReview(bookingId)
  const create = useCreateReview(bookingId)
  const toast = useToast()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const loaded = !!state.data

  // Le lien de l'e-mail et de la cloche finit par `#avis` : la page charge
  // après le défilement du navigateur, on y va une fois l'encart affiché.
  useEffect(() => {
    if (loaded && window.location.hash === '#avis') {
      document.getElementById('avis')?.scrollIntoView({ block: 'center' })
    }
  }, [loaded])

  if (!state.data) return null
  const { review, canReview, until, chefName } = state.data

  if (review) {
    return (
      <div id="avis" className="mt-5 border-t border-[rgba(31,42,55,0.08)] pt-5">
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-display text-base font-bold text-navy">Votre avis</h4>
          <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-mint-ink">
            <Check className="h-3 w-3" aria-hidden />
            Avis vérifié
          </span>
        </div>
        <p className="mt-2">
          <Stars rating={review.rating} size="md" />
        </p>
        {review.comment && (
          <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink-mid">
            {review.comment}
          </p>
        )}
        {review.status === 'hidden' && (
          <p className="mt-2 text-xs font-semibold text-amber-ink">
            Cet avis a été masqué par l’équipe Lab’s Food : vous avez reçu le motif par e-mail.
          </p>
        )}
        {review.reply && (
          <div className="mt-3 rounded-r-xl border-l-[3px] border-amber bg-cream-soft px-3 py-2.5 text-[13px] leading-relaxed text-ink-mid">
            <p>
              <span className="font-semibold text-navy">Réponse de {chefName}</span> ·{' '}
              {reviewDate(review.reply.createdAt)}
            </p>
            <p className="mt-0.5 whitespace-pre-line">{review.reply.body}</p>
          </div>
        )}
        <p className="mt-2 text-xs text-ink-soft">
          Publié le {reviewDate(review.createdAt)} · prestation du{' '}
          {reviewDate(review.prestationDate)}. Un avis publié ne se modifie plus ; pour un
          problème, passez par la messagerie.
        </p>
      </div>
    )
  }

  if (!canReview) return null

  const tropCourt = comment.trim().length > 0 && comment.trim().length < 10
  const submit = () => {
    if (rating === 0 || tropCourt) return
    create.mutate(
      { rating, comment: comment.trim() || undefined },
      {
        onSuccess: () => toast.success('Merci, votre avis est publié.'),
        onError: (error) => toast.error('Avis non publié', apiMessage(error)),
      },
    )
  }

  return (
    <div id="avis" className="mt-5 border-t border-[rgba(31,42,55,0.08)] pt-5">
      <h4 className="font-display text-base font-bold text-navy">
        Comment s’est passée votre session avec {chefName} ?
      </h4>
      <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-ink-mid">
        Votre avis aide les autres foyers à choisir. Il sera publié avec votre prénom, la date de
        la prestation et la mention « Avis vérifié ».
      </p>
      <div className="mt-3">
        <StarsInput value={rating} onChange={setRating} />
      </div>
      <label htmlFor="avis-commentaire" className="mt-4 block text-sm font-semibold text-navy">
        Votre commentaire <span className="font-normal text-ink-soft">(facultatif)</span>
      </label>
      <textarea
        id="avis-commentaire"
        className="input-base mt-1.5"
        rows={3}
        maxLength={2000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Ce qui vous a plu, ce qui pourrait être mieux…"
        aria-describedby={tropCourt ? 'avis-commentaire-aide' : undefined}
      />
      {tropCourt && (
        <p id="avis-commentaire-aide" className="mt-1 text-xs text-amber-ink">
          Un commentaire fait au moins 10 caractères, ou laissez le champ vide.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-soft">
          {until && `Vous avez jusqu’au ${reviewDate(until)} pour noter.`}
        </p>
        <button
          type="button"
          className="btn btn-primary text-sm"
          disabled={rating === 0 || tropCourt || create.isPending}
          onClick={submit}
        >
          {create.isPending ? 'Publication…' : 'Publier mon avis'}
        </button>
      </div>
    </div>
  )
}
