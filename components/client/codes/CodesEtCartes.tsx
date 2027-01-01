'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { CodeAPartager } from '@/components/shared/CodeAPartager'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { ApiError } from '@/lib/api/client'
import { pourcent, useAddGiftCard, useMyCodes, type MyCodes } from '@/lib/api/codes'
import { apiMessage } from '@/lib/api/messages'
import { offerEuros } from '@/lib/api/service-offers'
import { estCarteCadeau, type CodesEnLigne } from '@/lib/codes'
import { reasonText } from '@/lib/reason-codes'

const jour = (iso: string, annee = true) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    timeZone: 'Europe/Paris',
    day: 'numeric',
    month: 'long',
    ...(annee ? { year: 'numeric' } : {}),
  })

/** L'onglet « Codes et cartes cadeaux » du compte client (maquette validée le 23/12). */
export function CodesEtCartes({ enLigne }: { enLigne: CodesEnLigne }) {
  const codes = useMyCodes()
  if (codes.isPending) {
    return (
      <SkeletonGroup className="grid gap-5 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </SkeletonGroup>
    )
  }
  if (codes.isLoadingError) return <p className="text-sm text-ink-soft">{apiMessage(codes.error)}</p>
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      {enLigne.giftCardsUsable && (
        <Cartes
          giftCards={codes.data.giftCards}
          blockedUntil={codes.data.blockedUntil}
          enVente={enLigne.giftCards}
        />
      )}
      {enLigne.referral && <Parrainage referral={codes.data.referral} />}
    </div>
  )
}

const MOUVEMENT: Record<MyCodes['giftCards']['movements'][number]['kind'], string> = {
  added: 'Carte ajoutée',
  spent: 'Session réservée',
  returned: 'Session annulée, montant rendu',
  refunded: 'Carte remboursée',
  expired: 'Carte expirée',
}
const ENTRE = new Set(['added', 'returned'])

function Cartes({
  giftCards: { balanceCents, cards, movements },
  blockedUntil,
  enVente,
}: Pick<MyCodes, 'giftCards' | 'blockedUntil'> & { enVente: boolean }) {
  const premiere = cards[0]
  return (
    <section className="card-shell rounded-2xl p-5 lg:p-6">
      <h2 className="flex items-center gap-1.5 font-display text-lg font-bold text-navy">
        Mes cartes cadeaux
        <InfoPopover label="Comment utiliser une carte cadeau ?">
          Le solde se déduit de vos sessions, en une ou plusieurs fois.
        </InfoPopover>
      </h2>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-navy p-5 text-white">
        <div>
          <p className="text-xs text-white/75">Solde disponible</p>
          <p className="mt-1.5 font-display text-4xl font-bold leading-none tabular-nums text-amber">
            {offerEuros(balanceCents)}
          </p>
        </div>
        <p className="text-xs leading-relaxed text-white/80 sm:text-right">
          {premiere ? (
            <>
              {cards.length === 1 ? (
                <>
                  Offerte par {premiere.buyerName}
                  <br />À utiliser avant le {jour(premiere.expiresAt)}
                </>
              ) : (
                <>
                  {cards.length} cartes
                  <br />
                  {offerEuros(premiere.balanceCents)} à utiliser avant le {jour(premiere.expiresAt)}
                </>
              )}
            </>
          ) : (
            'Aucune carte pour l’instant'
          )}
        </p>
      </div>
      {movements.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--line)]">
          {movements.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0">
                <span className="block font-semibold text-navy">
                  {m.kind === 'spent' && m.session
                    ? `Session du ${jour(m.session.startsAt, false)}`
                    : MOUVEMENT[m.kind]}
                </span>
                <span className="text-xs text-ink-soft">
                  {m.session?.reference ?? jour(m.at)}
                </span>
              </span>
              <span className="whitespace-nowrap font-semibold tabular-nums text-navy">
                {ENTRE.has(m.kind) ? '+' : '−'} {offerEuros(Math.abs(m.amountCents))}
              </span>
            </li>
          ))}
        </ul>
      )}
      <AjouterCarte bloque={!!blockedUntil && new Date(blockedUntil) > new Date()} />
      {enVente && (
        <Link
          href="/carte-cadeau"
          className="mt-3 inline-flex min-h-10 items-center text-[13px] font-semibold text-navy underline underline-offset-4"
        >
          Offrir une carte cadeau
        </Link>
      )}
    </section>
  )
}

function AjouterCarte({ bloque }: { bloque: boolean }) {
  const [code, setCode] = useState('')
  const champ = useId()
  const ajouter = useAddGiftCard()
  const [erreur, setErreur] = useState<string | null>(null)

  const envoyer = () => {
    setErreur(null)
    if (!estCarteCadeau(code)) {
      setErreur('Une carte cadeau a la forme LF-XXXX-XXXX-XXXX. Un code promo se saisit au moment de réserver.')
      return
    }
    ajouter.mutate(code, {
      onSuccess: () => setCode(''),
      onError: (e) => {
        const body = e instanceof ApiError ? (e.body as { code?: string } | null) : null
        setErreur(
          body?.code === 'CODE_FORMAT'
            ? 'Il manque des caractères : une carte cadeau a la forme LF-XXXX-XXXX-XXXX.'
            : (reasonText(body) ?? apiMessage(e)),
        )
      },
    })
  }
  const message = bloque
    ? 'Trop d’essais. Réessayez dans 15 minutes, ou écrivez-nous depuis la messagerie.'
    : erreur

  return (
    <form
      className="mt-4"
      onSubmit={(e) => {
        e.preventDefault()
        envoyer()
      }}
    >
      <label htmlFor={champ} className="mb-1.5 block text-xs font-semibold text-navy">
        Ajouter une carte cadeau
      </label>
      <div className="flex gap-2">
        <input
          id={champ}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase())
            setErreur(null)
          }}
          placeholder="LF-XXXX-XXXX-XXXX"
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={bloque}
          aria-invalid={!!erreur}
          aria-describedby={message ? `${champ}-message` : undefined}
          className={`min-h-11 min-w-0 flex-1 rounded-xl border-[1.5px] bg-paper px-3.5 text-sm text-navy placeholder:text-ink-soft disabled:bg-cream-soft ${
            erreur ? 'border-red-600' : 'border-[var(--line-strong)]'
          }`}
        />
        <button
          type="submit"
          disabled={!code.trim() || bloque || ajouter.isPending}
          className="btn btn-outline disabled:opacity-50"
        >
          {ajouter.isPending ? 'Ajout…' : 'Ajouter'}
        </button>
      </div>
      {message && (
        <p
          id={`${champ}-message`}
          role="alert"
          className={`mt-2 text-[13px] leading-relaxed ${bloque ? 'text-ink-mid' : 'text-red-700'}`}
        >
          {message}
        </p>
      )}
    </form>
  )
}

function Parrainage({ referral: r }: Pick<MyCodes, 'referral'>) {
  return (
    <section className="card-shell rounded-2xl p-5 lg:p-6">
      <h2 className="flex items-center gap-1.5 font-display text-lg font-bold text-navy">
        Parrainez vos proches
        <InfoPopover label="Quand ma réduction arrive-t-elle ?">
          Votre réduction arrive quand la session de votre filleul est payée.
        </InfoPopover>
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-mid">
        Ils ont {pourcent(r.refereeBps)} de réduction sur leur première session. Vous aussi
        {r.sponsorBps === r.refereeBps ? '' : ` (${pourcent(r.sponsorBps)})`}, sur votre prochaine,
        une fois la leur réglée.
      </p>
      <CodeAPartager
        code={r.code}
        texte={`Avec mon code ${r.code}, tu as ${pourcent(r.refereeBps)} de réduction sur ta première session de batch cooking à domicile : https://www.labsfood.fr/menu`}
      />
      {r.people.length > 0 && (
        <>
          <ul className="mt-5 divide-y divide-[var(--line)] border-t border-[var(--line)]">
            {r.people.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block font-semibold text-navy">{p.name}</span>
                  <span className="text-xs text-ink-soft">
                    {p.settledAt
                      ? `Session réglée le ${jour(p.settledAt, false)}`
                      : p.sessionAt
                        ? `Session prévue le ${jour(p.sessionAt, false)}`
                        : 'Session annulée'}
                  </span>
                </span>
                <span
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                    p.reward === 'available' ? 'bg-mint text-mint-ink' : 'bg-cream-soft text-ink-mid'
                  }`}
                >
                  {p.reward === 'available'
                    ? `${pourcent(p.rewardBps)} à utiliser`
                    : p.reward === 'used'
                      ? 'Utilisée'
                      : 'En attente'}
                </span>
              </li>
            ))}
          </ul>
          {r.total > r.people.length && (
            <p className="mt-2 text-xs text-ink-soft">
              Les {r.people.length} derniers, sur {r.total} personnes parrainées.
            </p>
          )}
        </>
      )}
    </section>
  )
}
