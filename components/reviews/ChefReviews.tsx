'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { ReviewItem } from './ReviewItem'
import { ReviewsControlTip } from './ReviewsControlTip'
import { ratingLabel, useChefReviews } from '@/lib/api/reviews'

/**
 * La note et les derniers avis d'un batch cooker, sur sa fiche ouverte. La note
 * vient de l'API, à partir de 3 avis publiés ; en dessous, « 2 avis vérifiés »
 * sans moyenne. Du plus récent au plus ancien, jamais trié par note (CGU art. 9).
 */
export function ChefReviews({
  chefId,
  firstName,
  rating,
  reviewCount,
}: {
  chefId: string
  /** Pour « Réponse d'Amina ». */
  firstName: string
  rating: number | null
  reviewCount: number | null
}) {
  const [all, setAll] = useState(false)
  const count = reviewCount ?? 0
  const reviews = useChefReviews(count > 0 ? chefId : undefined, all ? 20 : 2)

  if (count === 0) {
    return <p className="mt-3 text-[13px] text-ink-soft">Pas encore d’avis.</p>
  }

  const items = reviews.data?.data ?? []
  return (
    <div className="mt-3">
      <p className="flex flex-wrap items-center gap-1.5 text-sm">
        <Star className="h-4 w-4 fill-amber text-amber" aria-hidden />
        {rating != null && (
          <span className="font-semibold tabular-nums text-navy">{ratingLabel(rating)}/5</span>
        )}
        <span className="text-ink-soft">
          {rating != null && '· '}
          {count} avis vérifié{count > 1 ? 's' : ''}
        </span>
        <ReviewsControlTip />
      </p>
      {items.length > 0 && (
        <div className="mt-3">
          {items.map((review) => (
            <ReviewItem key={review.id} review={review} replyAuthor={`Réponse de ${firstName}`} />
          ))}
        </div>
      )}
      {!all && count > items.length && items.length > 0 && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="text-[13px] font-semibold text-navy underline underline-offset-2"
        >
          Voir les {count} avis
        </button>
      )}
    </div>
  )
}
