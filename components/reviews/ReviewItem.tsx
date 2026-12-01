'use client'

import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Stars } from './Stars'
import { reviewDate, type Review } from '@/lib/api/reviews'

/**
 * Un avis, tel qu'il est publié : le prénom, la date de la prestation, la
 * mention « Avis vérifié » (D111-17 : on dit qu'il a été contrôlé), le texte et
 * la réponse du batch cooker. `children` : ce que l'espace chef ajoute dessous.
 */
export function ReviewItem({
  review,
  replyAuthor,
  children,
}: {
  review: Review
  /** « Amina » sur la fiche publique, « Votre réponse » dans l'espace chef. */
  replyAuthor: string
  children?: ReactNode
}) {
  return (
    <article className="border-t border-[rgba(31,42,55,0.08)] py-4 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-navy">{review.authorFirstName}</p>
        <Stars rating={review.rating} />
      </div>
      <p className="mt-0.5 text-xs text-ink-soft">
        Prestation du {reviewDate(review.prestationDate)} ·{' '}
        <span className="inline-flex items-center gap-1 font-semibold text-mint-ink">
          <Check className="h-3 w-3" aria-hidden />
          Avis vérifié
        </span>
      </p>
      {review.comment && (
        <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink-mid">
          {review.comment}
        </p>
      )}
      {review.reply && (
        <div className="mt-3 rounded-r-xl border-l-[3px] border-amber bg-cream-soft px-3 py-2.5 text-[13px] leading-relaxed text-ink-mid">
          <p>
            <span className="font-semibold text-navy">{replyAuthor}</span> ·{' '}
            {reviewDate(review.reply.createdAt)}
          </p>
          <p className="mt-0.5 whitespace-pre-line">{review.reply.body}</p>
        </div>
      )}
      {children}
    </article>
  )
}
