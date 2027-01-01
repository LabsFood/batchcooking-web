'use client'

import { useState } from 'react'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import { DitesParVosClients } from '@/components/chef/avis/DitesParVosClients'
import { ReviewItem } from '@/components/reviews/ReviewItem'
import { ReviewsControlTip } from '@/components/reviews/ReviewsControlTip'
import { Stars } from '@/components/reviews/Stars'
import { SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import {
  REPORT_REASONS,
  ratingLabel,
  reviewDate,
  useReceivedReviews,
  useReviewAction,
  type ReceivedReview,
  type ReportReason,
} from '@/lib/api/reviews'

/*
 * Les avis des clients du batch cooker (FLOW-06, CGU art. 9). Il ne peut ni
 * supprimer ni masquer un avis : il y répond une fois, publiquement, ou le
 * signale avec un motif, et l'équipe Lab’s Food tranche. L'avis reste en ligne
 * pendant l'examen.
 */
export default function ChefReviewsPage() {
  const [page, setPage] = useState(1)
  const reviews = useReceivedReviews(page)

  return (
    <ChefPage title="Avis" subtitle="Ce que vos clients retiennent de vos prestations.">
      {reviews.isPending ? (
        <SkeletonGroup label="Chargement de vos avis">
          <SkeletonCard className="h-32" />
          <SkeletonCard className="h-48" />
        </SkeletonGroup>
      ) : reviews.isLoadingError ? (
        <Card>
          <Empty text={apiMessage(reviews.error, 'Vos avis n’ont pas pu être chargés.')} />
        </Card>
      ) : reviews.data.meta.total === 0 ? (
        <Card>
          <Empty text="Aucun avis pour le moment. Ceux de vos clients s’afficheront ici après vos premières prestations." />
        </Card>
      ) : (
        <div className="space-y-5">
          <Summary summary={reviews.data.summary} />
          {page === 1 && <DitesParVosClients />}
          <Card>
            {reviews.data.data.map((review) => (
              <ReceivedItem key={review.id} review={review} />
            ))}
            {(reviews.data.meta.hasNextPage || page > 1) && (
              <div className="mt-4 flex justify-between border-t border-[rgba(31,42,55,0.08)] pt-4">
                <button
                  type="button"
                  className="text-[13px] font-semibold text-navy disabled:text-ink-soft"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  ← Plus récents
                </button>
                <button
                  type="button"
                  className="text-[13px] font-semibold text-navy disabled:text-ink-soft"
                  disabled={!reviews.data.meta.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Plus anciens →
                </button>
              </div>
            )}
          </Card>
        </div>
      )}
    </ChefPage>
  )
}

function Summary({
  summary,
}: {
  summary: {
    rating: number | null
    reviewCount: number
    distribution: Record<'1' | '2' | '3' | '4' | '5', number>
  }
}) {
  const max = Math.max(1, summary.reviewCount)
  return (
    <Card>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
        <div className="shrink-0">
          {summary.rating != null ? (
            <>
              <p className="font-display text-4xl font-bold tabular-nums text-navy">
                {ratingLabel(summary.rating)}
              </p>
              <Stars rating={Math.round(summary.rating)} size="md" />
            </>
          ) : (
            <p className="max-w-[12rem] text-[13px] leading-relaxed text-ink-mid">
              Votre note s’affichera à partir de 3 avis.
            </p>
          )}
          <p className="mt-1 flex items-center gap-1 text-xs text-ink-soft">
            {summary.reviewCount} avis vérifié{summary.reviewCount > 1 ? 's' : ''}
            <ReviewsControlTip />
          </p>
        </div>
        <div className="grid flex-1 gap-1.5">
          {(['5', '4', '3', '2', '1'] as const).map((n) => (
            <div
              key={n}
              className="grid grid-cols-[2rem_1fr_1.5rem] items-center gap-2 text-xs text-ink-soft"
            >
              <span>{n} ★</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-cream-deep">
                <span
                  className="block h-full rounded-full bg-amber"
                  style={{ width: `${(summary.distribution[n] / max) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums">{summary.distribution[n]}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

function ReceivedItem({ review }: { review: ReceivedReview }) {
  const action = useReviewAction()
  const toast = useToast()
  const [reply, setReply] = useState('')
  const [reporting, setReporting] = useState(false)
  const [reason, setReason] = useState<ReportReason | ''>('')
  const [detail, setDetail] = useState('')

  const sendReply = () =>
    action.mutate(
      { kind: 'reply', id: review.id, body: reply.trim() },
      {
        onSuccess: () => {
          setReply('')
          toast.success('Votre réponse est publiée.')
        },
        onError: (error) => toast.error('Réponse non publiée', apiMessage(error)),
      },
    )

  const sendReport = () => {
    if (!reason) return
    action.mutate(
      { kind: 'report', id: review.id, reason, detail: detail.trim() },
      {
        onSuccess: () => {
          setReporting(false)
          toast.success('Avis signalé', 'L’équipe Lab’s Food l’examine et vous répond par e-mail.')
        },
        onError: (error) => toast.error('Signalement non envoyé', apiMessage(error)),
      },
    )
  }

  return (
    <ReviewItem review={review} replyAuthor="Votre réponse">
      {review.status === 'hidden' && (
        <p className="mt-2 text-xs font-semibold text-amber-ink">
          Masqué par l’équipe Lab’s Food : il n’apparaît plus sur votre fiche ni dans votre note.
        </p>
      )}
      {review.report && (
        <p className="mt-2 text-xs text-ink-soft">
          Signalé le {reviewDate(review.report.createdAt)} ({REPORT_REASONS[review.report.reason]}
          ) ·{' '}
          {review.report.decidedAt
            ? `examiné le ${reviewDate(review.report.decidedAt)}`
            : 'en cours d’examen, l’avis reste en ligne'}
        </p>
      )}

      {!review.reply && review.status === 'published' && (
        <div className="mt-3">
          <label className="sr-only" htmlFor={`reponse-${review.id}`}>
            Votre réponse publique
          </label>
          <textarea
            id={`reponse-${review.id}`}
            className="input-base"
            rows={2}
            maxLength={1000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Votre réponse publique (une seule, visible sous l’avis)…"
          />
        </div>
      )}

      {reporting && (
        <div className="mt-3 rounded-xl bg-cream-soft p-3">
          <label className="block text-xs font-semibold text-navy" htmlFor={`motif-${review.id}`}>
            Motif du signalement
          </label>
          <select
            id={`motif-${review.id}`}
            className="input-base mt-1"
            value={reason}
            onChange={(e) => setReason(e.target.value as ReportReason)}
          >
            <option value="">Choisissez un motif</option>
            {(Object.keys(REPORT_REASONS) as ReportReason[]).map((key) => (
              <option key={key} value={key}>
                {REPORT_REASONS[key]}
              </option>
            ))}
          </select>
          <label className="mt-2 block text-xs font-semibold text-navy" htmlFor={`detail-${review.id}`}>
            Votre explication
          </label>
          <textarea
            id={`detail-${review.id}`}
            className="input-base mt-1"
            rows={2}
            maxLength={1000}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="Ce qui ne correspond pas à la prestation, ou ce qui pose problème…"
          />
          <p className="mt-1.5 text-xs text-ink-soft">
            L’avis reste en ligne pendant l’examen. L’équipe le maintient ou le masque, et vous
            répond par e-mail.
          </p>
          <div className="mt-2 flex justify-end gap-3">
            <button
              type="button"
              className="text-[13px] font-semibold text-ink-mid"
              onClick={() => setReporting(false)}
            >
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-navy text-xs"
              disabled={!reason || detail.trim().length < 10 || action.isPending}
              onClick={sendReport}
            >
              Envoyer le signalement
            </button>
          </div>
        </div>
      )}

      {(!review.report || (!review.reply && review.status === 'published')) && !reporting && (
        <div className="mt-2 flex items-center justify-between gap-3">
          {!review.report ? (
            <button
              type="button"
              className="text-[13px] font-semibold text-ink-mid hover:text-navy"
              onClick={() => setReporting(true)}
            >
              Signaler cet avis
            </button>
          ) : (
            <span />
          )}
          {!review.reply && review.status === 'published' && (
            <button
              type="button"
              className="btn btn-outline text-xs"
              disabled={reply.trim().length < 2 || action.isPending}
              onClick={sendReply}
            >
              Publier la réponse
            </button>
          )}
        </div>
      )}
    </ReviewItem>
  )
}
