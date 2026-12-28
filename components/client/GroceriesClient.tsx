'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  Receipt,
  ShieldCheck,
  RotateCcw,
  ShoppingBasket,
  X,
  XCircle,
} from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { ArgentEnSecurite } from '@/components/shared/ArgentEnSecurite'
import { useBookingDocument } from '@/lib/api/contract'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { apiMessage } from '@/lib/api/messages'
import {
  euros,
  HOLD_FAILURE,
  type GroceryLine,
  useApproveGroceryLine,
  useCancelGroceries,
  useConfirmGroceries,
  useConfirmGroceriesCard,
  useContestGroceryLine,
  useGroceries,
  useGroceryReceiptUrl,
  useRetryGroceriesHold,
  useStartGroceriesCard,
} from '@/lib/api/groceries'

/* ─────────────────────────────────────────────────────────────────────────────
   Les courses payées à part, côté client (Recettes, lot 6).

   La carte est enregistrée sur une page Stripe ; le Budget Courses y est réservé
   48 h avant la séance (l'empreinte, pas un paiement). Le message avant les
   courses demande de confirmer ou d'annuler avant l'heure limite. Les tickets
   sont prélevés 24 h après leur dépôt, au centime près ; une ligne se conteste
   pendant 48 h.
   ───────────────────────────────────────────────────────────────────────────── */

const when = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Paris',
      })
    : ''

/** « dans 3 h 20 » jusqu'à une échéance, relu chaque minute. */
function useCountdown(iso: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])
  if (!iso) return null
  const left = new Date(iso).getTime() - now
  if (left <= 0) return 'échéance passée'
  const h = Math.floor(left / 3_600_000)
  const m = Math.floor((left % 3_600_000) / 60_000)
  return h >= 48 ? `dans ${Math.floor(h / 24)} jours` : h > 0 ? `dans ${h} h ${m} min` : `dans ${m} min`
}

export default function GroceriesClient({
  bookingId,
  forfaitPaid = false,
}: {
  bookingId: string
  /** La prestation est réglée : le forfait courses déjà payé n'est pas remboursé après le Verrouillage. */
  forfaitPaid?: boolean
}) {
  const query = useGroceries(bookingId, 'client')
  const start = useStartGroceriesCard()
  const confirmCard = useConfirmGroceriesCard()
  const retry = useRetryGroceriesHold()
  const confirm = useConfirmGroceries()
  const cancel = useCancelGroceries()
  const [askCancel, setAskCancel] = useState(false)
  const params = useSearchParams()
  const router = useRouter()
  const returned = params.get('groceries_session')
  const handled = useRef(false)
  const deadlineIn = useCountdown(query.data?.notice?.cancelDeadline)

  // Retour de la page Stripe : la carte est enregistrée, on l'annonce à l'API une fois.
  useEffect(() => {
    if (!returned || handled.current) return
    handled.current = true
    confirmCard.mutate(
      { bookingId, sessionId: returned },
      { onSettled: () => router.replace(`/espace-client/commandes/${bookingId}`) },
    )
  }, [returned, bookingId, confirmCard, router])

  const g = query.data
  if (!g || !g.applies) return null
  const status = g.status
  const toCard = () =>
    start.mutate(bookingId, { onSuccess: ({ url }) => window.location.assign(url) })
  const busy = start.isPending || confirmCard.isPending || retry.isPending
  const error = start.error ?? confirmCard.error ?? retry.error ?? confirm.error

  return (
    <div className="rounded-2xl card-shell p-6">
      <h3 className="mb-1 flex flex-wrap items-center gap-2 font-display text-lg font-bold text-navy">
        <ShoppingBasket className="h-5 w-5 text-amber" aria-hidden /> Vos courses
        <InfoPopover label="Qu’est-ce que le Budget Courses ?">
          Le maximum que votre batch cooker peut dépenser pour vos courses, {euros(g.budgetCents)} au
          plus. Il ne le dépasse jamais. Les courses se règlent par carte uniquement : le e-CESU et
          l’avance immédiate couvrent le service, pas les denrées.
        </InfoPopover>
      </h3>
      <p className="mb-4 text-[13px] text-ink-mid">
        Budget Courses : <strong className="text-navy">{euros(g.budgetCents)}</strong>
      </p>

      {status === 'cancelled' ? (
        <p className="rounded-2xl bg-cream-soft px-4 py-3 text-sm text-ink-mid">
          <XCircle className="mr-1.5 inline h-4 w-4 text-ink-soft" aria-hidden />
          Courses annulées
          {g.cancelled?.by === 'system' ? ' : la carte n’a pas pu être utilisée à temps' : ''}. Vous
          achetez vous-même les ingrédients de votre liste finale.
          {g.forfaitWaivedCents > 0 && ` Le forfait courses (${euros(g.forfaitWaivedCents)}) a été retiré de la prestation.`}
          <span className="mt-1 block">Mandat de débours révoqué : aucune course ne vous sera débitée.</span>
        </p>
      ) : (
        <>
          {/* La carte et l'empreinte */}
          <div className="rounded-2xl bg-cream-soft px-4 py-3 text-sm">
            <p className="flex flex-wrap items-center gap-1.5 font-semibold text-navy">
              <CreditCard className="h-4 w-4 text-amber" aria-hidden />
              {g.card ? `Carte ${g.card.brand ?? ''} ···· ${g.card.last4}` : 'Aucune carte enregistrée'}
            </p>
            <p className="mt-1 text-[13px] text-ink-mid">
              {g.hold?.placedAt
                ? `Budget réservé le ${when(g.hold.placedAt)}.`
                : status === 'hold_failed'
                  ? ''
                  : g.waitingChefAccount
                    ? 'Le compte de paiement de votre batch cooker n’est pas encore prêt : votre Budget sera réservé dès qu’il le sera. Rien à faire de votre côté.'
                    : new Date(g.opensAt) <= new Date()
                      ? // Réservée après le Verrouillage : l'empreinte part dans la minute.
                        'Votre Budget est en cours de réservation sur cette carte.'
                      : `Le Budget sera réservé le ${when(g.opensAt)}.`}
            </p>
            {(status === 'awaiting_card' || status === 'card_saved' || status === 'hold_failed') && (
              <button type="button" onClick={toCard} disabled={busy} className="btn btn-outline mt-2 text-xs disabled:opacity-50">
                <CreditCard className="h-3.5 w-3.5" aria-hidden />
                {g.card ? 'Changer de carte' : 'Enregistrer ma carte'}
              </button>
            )}
          </div>

          {status === 'hold_failed' && (
            <ArgentEnSecurite
              espace="client"
              className="mt-3"
              rassure="Rien n’a été débité. Vos courses sont toujours prévues."
              raison={
                <>
                  {HOLD_FAILURE[g.hold?.failureCode ?? ''] ??
                    `Votre banque a refusé de réserver le budget courses (${euros(g.budgetCents)} au plus).`}{' '}
                  {g.hold?.fixBefore && new Date(g.hold.fixBefore) > new Date()
                    ? `Changez de carte ou réessayez avant le ${when(g.hold.fixBefore)}, sinon vous ferez les courses vous-même.`
                    : 'Changez de carte ou réessayez dès maintenant, sinon vous ferez les courses vous-même.'}
                </>
              }
              actions={[
                { label: 'Changer de carte', onClick: toCard, disabled: busy, pending: start.isPending },
                { label: 'Réessayer', onClick: () => retry.mutate(bookingId), disabled: busy, pending: retry.isPending },
              ]}
            />
          )}

          {g.mandate && status !== 'hold_failed' && (
            <Autorisation
              bookingId={bookingId}
              maxCents={g.mandate.maxCents || g.budgetCents}
              acceptedAt={g.mandate.acceptedAt}
            />
          )}

          {/* Le message avant les courses */}
          {g.notice && (status === 'notice_sent' || status === 'awaiting_client') && (
            <div className="mt-3 rounded-2xl border border-amber/50 bg-amber-soft/60 px-4 py-3 text-[13px] text-navy">
              <p className="font-semibold">Votre batch cooker fera les courses le {when(g.notice.shoppingAt)}.</p>
              <p className="mt-1 text-ink-mid">
                {status === 'awaiting_client'
                  ? 'L’heure limite est passée : il attend votre réponse pour faire les courses.'
                  : `Vous pouvez les annuler jusqu’au ${when(g.notice.cancelDeadline)} (${deadlineIn}).`}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => confirm.mutate(bookingId)} disabled={confirm.isPending} className="btn btn-primary text-xs disabled:opacity-50">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Confirmer les courses
                </button>
                <button type="button" onClick={() => setAskCancel(true)} className="btn btn-outline text-xs">
                  Annuler les courses
                </button>
              </div>
            </div>
          )}
          {status === 'confirmed' && (
            <p className="mt-3 flex items-center gap-1.5 text-[13px] text-mint-ink">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              Courses confirmées{g.notice?.confirmedBy === 'silence' ? ' (sans annulation avant l’heure limite)' : ''}.
            </p>
          )}
          {['awaiting_card', 'card_saved', 'hold_placed', 'hold_failed', 'confirmed'].includes(status ?? '') && (
            <button type="button" onClick={() => setAskCancel(true)} className="mt-3 text-[12px] font-semibold text-ink-soft underline-offset-2 hover:underline">
              Je préfère faire les courses moi-même
            </button>
          )}

          {g.receiptsSubmittedAt && <Receipts bookingId={bookingId} />}
        </>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[12px] text-red-700">
          {apiMessage(error, 'L’opération n’a pas abouti.')}
        </p>
      )}

      <ConfirmDialog
        open={askCancel}
        onClose={() => setAskCancel(false)}
        onConfirm={() => cancel.mutate({ bookingId }, { onSuccess: () => setAskCancel(false) })}
        pending={cancel.isPending}
        error={cancel.isError ? apiMessage(cancel.error, 'L’annulation n’a pas abouti.') : null}
        tone="danger"
        title="Annuler les courses ?"
        lead="Vous achèterez vous-même les ingrédients de votre liste finale."
        detail={
          // Des mots simples (06/12) : ni « empreinte » ni « Verrouillage » ici.
          new Date(g.opensAt) > new Date() ? (
            'Votre session est maintenue. Rien ne vous sera débité pour les courses.'
          ) : (
            <>
              Votre session est maintenue. Le budget courses bloqué sur votre carte est débloqué :
              vous ne serez pas débité.
              {forfaitPaid && <span className="mt-1 block">Le forfait courses déjà réglé n’est pas remboursé.</span>}
            </>
          )
        }
        confirmLabel="Annuler les courses"
      />
    </div>
  )
}

/**
 * A25 (MajorD, 08/12) : ce que le foyer a autorisé, en trois lignes toujours
 * pareilles : ce que nous faisons, ce que nous ne ferons jamais, comment le retirer.
 */
function Autorisation({
  bookingId,
  maxCents,
  acceptedAt,
}: {
  bookingId: string
  maxCents: number
  acceptedAt: string
}) {
  const document = useBookingDocument()
  const le = new Date(acceptedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Paris' })
  return (
    <div className="mt-3 rounded-2xl border border-[rgba(31,42,55,0.08)] bg-paper px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-navy">Ce que vous avez autorisé le {le}</p>
        <button
          type="button"
          onClick={() =>
            document.mutate({ id: bookingId, kind: 'debours-mandate', filename: 'mandat-de-debours.pdf' })
          }
          disabled={document.isPending}
          className="text-xs font-semibold text-ink-mid underline underline-offset-2 hover:text-navy disabled:opacity-50"
        >
          Lire le mandat (PDF)
        </button>
      </div>
      <ul className="mt-1 space-y-2.5 text-[13px] leading-relaxed text-ink-mid">
        <li className="flex gap-2.5">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-ink" aria-hidden />
          <span>
            <strong className="block text-navy">Ce que nous faisons</strong>
            Réserver {euros(maxCents)} au plus sur votre carte 48 h avant la séance, puis prélever le
            total exact des tickets. Le reste est libéré aussitôt.
          </span>
        </li>
        <li className="flex gap-2.5">
          <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--bad-ink)]" aria-hidden />
          <span>
            <strong className="block text-navy">Ce que nous ne ferons jamais</strong>
            Dépasser {euros(maxCents)}, ni prélever un article sans son ticket. Vous avez 48 h pour
            contester une ligne.
          </span>
        </li>
        <li className="flex gap-2.5">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-navy" aria-hidden />
          <span>
            <strong className="block text-navy">Comment le retirer</strong>
            « Je préfère faire les courses moi-même », jusqu’à l’heure limite. Rien ne vous est débité
            pour les courses.
          </span>
        </li>
      </ul>
    </div>
  )
}

function Receipts({ bookingId }: { bookingId: string }) {
  const { data: g } = useGroceries(bookingId, 'client')
  const approve = useApproveGroceryLine()
  const contest = useContestGroceryLine()
  const receiptUrl = useGroceryReceiptUrl('client')
  const [contesting, setContesting] = useState<GroceryLine | null>(null)
  const [reason, setReason] = useState('')
  // MajorD 01/12 : on conteste un seul article du ticket, pas tout le ticket.
  const [scope, setScope] = useState<'article' | 'line'>('article')
  const [article, setArticle] = useState('')
  const [price, setPrice] = useState('')
  const contestIn = useCountdown(g?.contestClosesAt)
  if (!g) return null
  const open = g.contestClosesAt ? new Date(g.contestClosesAt) > new Date() : false

  const priceCents = Math.round(Number(price.replace(',', '.')) * 100)
  const priceOk =
    scope === 'line' ||
    (article.trim() !== '' &&
      Number.isFinite(priceCents) &&
      priceCents > 0 &&
      priceCents <= (contesting?.amountCents ?? 0))
  const closeContest = () => {
    setContesting(null)
    setReason('')
    setArticle('')
    setPrice('')
    setScope('article')
  }
  const due = g.dueCents ?? null

  const show = (receiptId: string) =>
    receiptUrl.mutate({ bookingId, receiptId }, { onSuccess: ({ url }) => window.open(url, '_blank', 'noopener') })

  return (
    <div className="mt-4 border-t border-[rgba(31,42,55,0.07)] pt-4">
      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-navy">
        <Receipt className="h-4 w-4 text-amber" aria-hidden /> Tickets : {euros(g.receiptsTotalCents ?? 0)}
        <InfoPopover label="Comment contester une ligne ?">
          Vous avez 48 h après le dépôt des tickets pour contester un article ou une ligne. Il est
          prélevé, puis vous est remboursé si la contestation est fondée : seul l’article contesté,
          jamais le reste du ticket.
        </InfoPopover>
      </p>
      {!g.capture && due !== null && due !== g.receiptsTotalCents && (
        <p className="mt-0.5 text-[13px] text-navy">
          À prélever : <strong className="tabular-nums">{euros(due)}</strong>
          <span className="text-ink-soft"> (lignes sans ticket non acceptées et contestations fondées retirées)</span>
        </p>
      )}
      <p className="mt-0.5 text-[12px] text-ink-soft">
        {g.capture
          ? `${euros(g.capture.cents ?? 0)} prélevés le ${when(g.capture.at)} ; le reste de l’empreinte est libéré.`
          : g.captureDueAt
            ? `Prélèvement le ${when(g.captureDueAt)}.`
            : 'Prélèvement à venir.'}
        {g.refundedCents > 0 && ` ${euros(g.refundedCents)} remboursés.`}
        {open && ` Contestation possible ${contestIn}.`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {g.receipts.map((r, i) => (
          <button key={r.id} type="button" onClick={() => show(r.id)} className="btn btn-outline text-[11px]">
            <FileText className="h-3.5 w-3.5" aria-hidden /> Ticket {i + 1}
          </button>
        ))}
      </div>
      <ul className="mt-3 space-y-1.5">
        {g.lines.map((line) => (
          <li key={line.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream-soft px-3 py-2 text-[13px]">
            <span className="min-w-0 text-navy">
              {line.label}
              {!line.receiptId && (
                <span className="ml-1.5 text-[11px] text-ink-soft">
                  {line.clientApprovedAt ? '(sans ticket, accepté)' : '(sans ticket : non remboursé sauf accord)'}
                </span>
              )}
              {line.contestedAt && (
                <span className="ml-1.5 text-[11px] font-semibold text-amber-deep">
                  {line.decision === 'upheld'
                    ? line.refundedCents > 0
                      ? `contestation fondée, ${euros(line.refundedCents)} remboursés`
                      : `contestation fondée, ${euros(line.upheldCents ?? line.amountCents)} retirés du prélèvement`
                    : line.decision === 'rejected'
                      ? 'contestation rejetée'
                      : line.contestedCents
                        ? `${euros(line.contestedCents)} contestés, en cours d’examen`
                        : 'contestée, en cours d’examen'}
                </span>
              )}
            </span>
            <span className="flex items-center gap-2">
              <span className="tabular-nums text-ink-mid">{euros(line.amountCents)}</span>
              {!line.receiptId && !line.clientApprovedAt && !g.capture && (
                <button type="button" onClick={() => approve.mutate({ bookingId, lineId: line.id })} className="text-[11px] font-semibold text-navy underline-offset-2 hover:underline">
                  J’accepte
                </button>
              )}
              {open && !line.contestedAt && (line.receiptId || line.clientApprovedAt) && (
                <button type="button" onClick={() => setContesting(line)} className="text-[11px] font-semibold text-red-700 underline-offset-2 hover:underline">
                  Contester
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={contesting !== null}
        onClose={closeContest}
        onConfirm={() =>
          contesting &&
          reason.trim() &&
          priceOk &&
          contest.mutate(
            {
              bookingId,
              lineId: contesting.id,
              reason: scope === 'article' ? `${article.trim()} : ${reason.trim()}` : reason.trim(),
              ...(scope === 'article' && priceCents < contesting.amountCents && { contestedCents: priceCents }),
            },
            { onSuccess: closeContest },
          )
        }
        pending={contest.isPending}
        error={contest.isError ? apiMessage(contest.error, 'La contestation n’a pas été enregistrée.') : null}
        title={`Contester « ${contesting?.label ?? ''} » ?`}
        lead="Lab’s Food examine la contestation avec votre batch cooker. Si elle est fondée, seul ce que vous contestez vous est remboursé."
        confirmLabel={scope === 'article' ? 'Contester l’article' : 'Contester la ligne'}
      >
        <div className="mt-2 space-y-2 text-[12px] text-ink-mid">
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
            <legend className="sr-only">Que contestez-vous ?</legend>
            <label className="flex items-center gap-1.5">
              <input type="radio" name="scope" checked={scope === 'article'} onChange={() => setScope('article')} />
              Un article du ticket
            </label>
            <label className="flex items-center gap-1.5">
              <input type="radio" name="scope" checked={scope === 'line'} onChange={() => setScope('line')} />
              Toute la ligne ({euros(contesting?.amountCents ?? 0)})
            </label>
          </fieldset>
          {scope === 'article' && (
            <div className="grid grid-cols-[1fr_7rem] gap-2">
              <label className="block">
                Article
                <input value={article} onChange={(e) => setArticle(e.target.value)} maxLength={120} placeholder="Ex. : cuisses de poulet" className="input-base mt-1 text-sm" />
              </label>
              <label className="block">
                Prix (€)
                <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="4,50" className="input-base mt-1 text-sm tabular-nums" />
              </label>
            </div>
          )}
          {scope === 'article' && price !== '' && !priceOk && article.trim() !== '' && (
            <p className="text-red-700">Le prix doit être compris entre 0,01 € et {euros(contesting?.amountCents ?? 0)}.</p>
          )}
          <div>
            <span className="flex items-center gap-1">
              <label htmlFor="contest-reason">Pourquoi ?</label>
              <InfoPopover label="Qu’est-ce qui reste conforme à ma liste ?" icon="help">
                Le ticket ne porte pas votre nom : il doit correspondre à votre liste validée. Si
                le format demandé n’existe pas (150 g de riz), votre batch cooker prend le plus
                proche ; si un produit manque, un équivalent. Ces deux cas ne se contestent pas.
              </InfoPopover>
            </span>
            <textarea id="contest-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={800} className="input-base mt-1 text-sm" />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  )
}
