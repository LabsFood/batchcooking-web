'use client'

import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowRight, Check } from 'lucide-react'
import { Partie } from '@/components/client/reservation/Etapes'
import { track } from '@/lib/analytics'
import { CARTE_CADEAU, useAcheterCarte, useCartePayee } from '@/lib/api/codes'
import { apiMessage } from '@/lib/api/messages'
import { cn } from '@/lib/utils'
import { CarteVisuel } from './CarteVisuel'

const MONTANTS = [50, 100, 150]
const REGLES = [
  'Pas besoin de compte pour l’offrir.',
  'Valable 6 mois, en une ou plusieurs fois.',
  '14 jours pour changer d’avis, tant qu’elle n’a pas servi.',
  'Elle se déduit du total de la session, puis le crédit d’impôt de 50 % s’applique au reste.',
]
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** « 100 € », « 75,50 € » : le prix public d'une carte, sans détail de TVA (MajorD, 23/12). */
const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  })

/** `YYYY-MM-DD` à Paris, décalé de quelques jours ou mois. */
function jourParis({ jours = 0, mois = 0, depuis }: { jours?: number; mois?: number; depuis?: string } = {}) {
  const base = depuis ?? new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
  const [a, m, j] = base.split('-').map(Number)
  // Le 31 août plus six mois : le dernier jour de février, jamais le 3 mars.
  const dernier = new Date(Date.UTC(a, m - 1 + mois + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + mois, Math.min(j, dernier) + jours)).toISOString().slice(0, 10)
}

export function AchatCarteCadeau() {
  const params = useSearchParams()
  const retour = params.get('carte')
  if (retour === 'payee') return <Merci sessionId={params.get('session_id')} />
  return <Formulaire annulee={retour === 'annulee'} />
}

type Saisie = Record<
  'autre' | 'recipientName' | 'recipientEmail' | 'buyerName' | 'buyerEmail' | 'message' | 'sendOn',
  string
>
const VIDE: Saisie = {
  autre: '',
  recipientName: '',
  recipientEmail: '',
  buyerName: '',
  buyerEmail: '',
  message: '',
  sendOn: '',
}

function Formulaire({ annulee }: { annulee: boolean }) {
  const [montant, setMontant] = useState<number | 'autre'>(100)
  const [plusTard, setPlusTard] = useState(false)
  const [v, setV] = useState<Saisie>(VIDE)
  const [erreurs, setErreurs] = useState<Partial<Saisie>>({})
  const acheter = useAcheterCarte()

  const poser = (cle: keyof Saisie) => (valeur: string) => {
    setV((x) => ({ ...x, [cle]: valeur }))
    setErreurs((x) => ({ ...x, [cle]: undefined }))
  }
  const cents =
    montant === 'autre' ? Math.round(Number(v.autre.replace(',', '.')) * 100) || 0 : montant * 100
  const montantOk = cents >= CARTE_CADEAU.minCents && cents <= CARTE_CADEAU.maxCents
  const demain = jourParis({ jours: 1 })
  const dansUnAn = jourParis({ mois: 12 })
  const expire = jourParis({ mois: 6, depuis: plusTard && v.sendOn ? v.sendOn : undefined })

  const payer = () => {
    const e: Partial<Saisie> = {}
    if (!montantOk) e.autre = 'Choisissez un montant de 30 à 300 €.'
    if (v.recipientName.trim().length < 2) e.recipientName = 'Indiquez à qui vous l’offrez.'
    if (!EMAIL.test(v.recipientEmail.trim())) e.recipientEmail = 'Cet e-mail ne semble pas complet.'
    if (v.buyerName.trim().length < 2) e.buyerName = 'Indiquez votre nom : il figure sur la carte.'
    if (!EMAIL.test(v.buyerEmail.trim())) e.buyerEmail = 'Cet e-mail ne semble pas complet.'
    if (plusTard && (!v.sendOn || v.sendOn < demain || v.sendOn > dansUnAn))
      e.sendOn = 'Choisissez un jour à partir de demain, dans l’année qui vient.'
    setErreurs(e)
    const premier = Object.keys(e)[0]
    if (premier) {
      document.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus()
      return
    }
    acheter.mutate(
      {
        amountCents: cents,
        recipientName: v.recipientName.trim(),
        recipientEmail: v.recipientEmail.trim(),
        buyerName: v.buyerName.trim(),
        buyerEmail: v.buyerEmail.trim(),
        ...(v.message.trim() ? { message: v.message.trim() } : {}),
        ...(plusTard ? { sendOn: v.sendOn } : {}),
        returnUrl: `${window.location.origin}/carte-cadeau`,
      },
      {
        onSuccess: ({ url }) => {
          track('gift_card_checkout', { amountCents: cents, plusTard })
          window.location.href = url
        },
      },
    )
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="container-xl pb-40 pt-28 lg:pt-32">
        <h1 className="font-display text-[32px] font-bold leading-tight text-navy lg:text-[42px]">
          Offrez une semaine de repas faits maison
        </h1>
        <p className="mt-3 max-w-2xl text-base text-ink-mid">
          Un batch cooker vient chez la personne que vous gâtez et prépare ses repas de la semaine.
          Elle choisit ses plats, sa date et son batch cooker.
        </p>
        {annulee && (
          <p role="status" className="mt-5 max-w-2xl rounded-2xl bg-amber-soft/70 px-4 py-3 text-sm text-navy">
            Le paiement n’a pas été fait : rien n’a été débité. Vous pouvez recommencer.
          </p>
        )}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            payer()
          }}
          className="mt-9 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_25rem]"
        >
          <div className="card-shell min-w-0 rounded-2xl p-5 sm:p-7 [&>section+section]:mt-7 [&>section+section]:border-t [&>section+section]:border-[rgba(31,42,55,0.07)] [&>section+section]:pt-7">
            <Partie numero={1} titre="Quel montant ?">
              <div role="radiogroup" aria-label="Montant de la carte" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[...MONTANTS, 'autre' as const].map((m) => (
                  <Tuile key={m} nom="montant" choisi={montant === m} onChoisir={() => setMontant(m)}>
                    <span className="flex min-h-[2rem] items-center justify-center font-display text-xl font-bold text-navy">
                      {m === 'autre' ? 'Autre' : euros(m * 100)}
                    </span>
                  </Tuile>
                ))}
              </div>
              {montant === 'autre' ? (
                <div className="mt-4 max-w-56">
                  <Champ
                    label="Montant en euros"
                    name="autre"
                    inputMode="decimal"
                    value={v.autre}
                    onValue={poser('autre')}
                    erreur={erreurs.autre}
                    aide="De 30 à 300 €."
                  />
                </div>
              ) : (
                <p className="mt-2.5 text-xs text-ink-soft">« Autre » : de 30 à 300 €.</p>
              )}
            </Partie>
            <Partie numero={2} titre="Pour qui ?">
              <div className="grid gap-4 sm:grid-cols-2">
                <Champ label="Son prénom et son nom" name="recipientName" maxLength={120} value={v.recipientName} onValue={poser('recipientName')} erreur={erreurs.recipientName} />
                <Champ label="Son e-mail" name="recipientEmail" type="email" maxLength={320} value={v.recipientEmail} onValue={poser('recipientEmail')} erreur={erreurs.recipientEmail} aide="Nous envoyons la carte cadeau à cette adresse." />
                <Champ label="De la part de" name="buyerName" autoComplete="name" maxLength={120} value={v.buyerName} onValue={poser('buyerName')} erreur={erreurs.buyerName} />
                <Champ label="Votre e-mail" name="buyerEmail" type="email" autoComplete="email" maxLength={320} value={v.buyerEmail} onValue={poser('buyerEmail')} erreur={erreurs.buyerEmail} aide="Pour votre reçu." />
              </div>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-xs font-semibold text-navy">
                  Votre petit mot (facultatif)
                </span>
                <textarea
                  value={v.message}
                  onChange={(e) => poser('message')(e.target.value)}
                  maxLength={CARTE_CADEAU.messageMax}
                  rows={3}
                  className={CHAMP}
                />
              </label>
              <p className="mt-3 text-xs text-ink-soft">
                <Etoile /> Champ obligatoire
              </p>
            </Partie>
            <Partie numero={3} titre="Quand l’envoyer ?">
              <div role="radiogroup" aria-label="Date d’envoi" className="grid gap-2.5 sm:grid-cols-2">
                {[
                  { titre: 'Dès que possible', texte: 'Dans les 2 heures après le paiement', oui: false },
                  { titre: 'À une date précise', texte: 'Vous choisissez le jour', oui: true },
                ].map((o) => (
                  <Tuile key={o.titre} nom="envoi" choisi={plusTard === o.oui} onChoisir={() => setPlusTard(o.oui)}>
                    <span className="block text-sm font-semibold text-navy">{o.titre}</span>
                    <span className="mt-0.5 block text-xs text-ink-mid">{o.texte}</span>
                  </Tuile>
                ))}
              </div>
              {plusTard && (
                <div className="mt-4 max-w-56">
                  <Champ label="Jour d’envoi" name="sendOn" type="date" min={demain} max={dansUnAn} value={v.sendOn} onValue={poser('sendOn')} erreur={erreurs.sendOn} aide="Envoyée le matin, à 8 h." />
                </div>
              )}
            </Partie>
          </div>

          <div className="space-y-4 lg:sticky lg:top-28">
            <CarteVisuel
              montant={euros(montantOk ? cents : CARTE_CADEAU.minCents)}
              expire={new Date(`${expire}T12:00:00`).toLocaleDateString('fr-FR')}
            />
            <div className="card-shell rounded-2xl p-6">
              <p className="flex items-center justify-between text-sm font-semibold text-navy">
                <span>Carte cadeau</span>
                <span className="tabular-nums">{montantOk ? euros(cents) : 'Montant à choisir'}</span>
              </p>
              <button
                type="submit"
                disabled={acheter.isPending || acheter.isSuccess}
                className="btn btn-primary mt-4 min-h-[3.25rem] w-full justify-center text-[15px] disabled:opacity-60"
              >
                {acheter.isPending || acheter.isSuccess
                  ? 'Ouverture du paiement…'
                  : montantOk
                    ? `Payer ${euros(cents)}`
                    : 'Payer'}
                <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
              </button>
              {acheter.isError && (
                <p role="alert" className="mt-3 text-[13px] leading-relaxed text-red-700">
                  {apiMessage(acheter.error)}
                </p>
              )}
              <Regles />
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

function Regles() {
  return (
    <ul className="mt-4 space-y-2.5 text-[13px] leading-relaxed text-ink-mid">
      {REGLES.map((t) => (
        <li key={t} className="flex gap-2">
          <Check className="mt-1 h-4 w-4 shrink-0 text-mint-ink" aria-hidden />
          {t}
        </li>
      ))}
    </ul>
  )
}

function Merci({ sessionId }: { sessionId: string | null }) {
  const carte = useCartePayee(sessionId)
  const d = carte.data
  const attente = !!sessionId && !d?.paid && !carte.isError
  return (
    <div className="min-h-screen bg-cream">
      <div className="container-xl max-w-2xl pb-40 pt-28 lg:pt-32" aria-live="polite">
        <h1 className="font-display text-[32px] font-bold leading-tight text-navy lg:text-[42px]">
          {d?.paid ? 'Merci, votre carte cadeau est prête' : attente ? 'Nous vérifions votre paiement' : 'Merci pour votre commande'}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-mid">
          {d?.paid
            ? d.sendOn
              ? `${d.recipientName} recevra sa carte de ${euros(d.amountCents)} le ${new Date(d.sendOn).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })}.`
              : `${d.recipientName} reçoit sa carte de ${euros(d.amountCents)} par e-mail dans les 2 heures.`
            : attente
              ? 'Cela prend quelques secondes.'
              : 'Votre reçu arrive par e-mail. Si vous ne le voyez pas dans l’heure, écrivez-nous.'}
        </p>
        {!attente && (
          <div className="mt-7 flex flex-wrap gap-2">
            <Link href="/menu" className="btn btn-primary">
              Voir les menus
              <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
            </Link>
            <Link href="/carte-cadeau" className="btn btn-outline">
              Offrir une autre carte
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

/* ── Champs ────────────────────────────────────────────────────────────────── */

const CHAMP =
  'w-full rounded-xl border-[1.5px] border-[var(--line-strong)] bg-paper px-3.5 py-3 text-sm text-navy outline-none focus-visible:border-navy'

const Etoile = () => <span className="text-red-600">*</span>

function Champ({
  label,
  aide,
  erreur,
  onValue,
  ...rest
}: {
  label: string
  aide?: string
  erreur?: string
  onValue: (v: string) => void
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const sous = erreur ?? aide
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-navy">
        {label} <Etoile />
      </label>
      <input
        id={id}
        required
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={!!erreur}
        aria-describedby={sous ? `${id}-aide` : undefined}
        className={cn(CHAMP, erreur && 'border-red-600')}
        {...rest}
      />
      {sous && (
        <p id={`${id}-aide`} className={cn('mt-1 text-xs', erreur ? 'text-red-700' : 'text-ink-soft')}>
          {sous}
        </p>
      )}
    </div>
  )
}

function Tuile({
  nom,
  choisi,
  onChoisir,
  children,
}: {
  nom: string
  choisi: boolean
  onChoisir: () => void
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'cursor-pointer rounded-xl border-[1.5px] px-4 py-3.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber has-[:focus-visible]:ring-offset-2',
        choisi
          ? 'border-navy bg-[#FEF6E9] shadow-[inset_0_0_0_1px_var(--navy)]'
          : 'border-[var(--line-strong)] bg-paper',
      )}
    >
      <input type="radio" name={nom} checked={choisi} onChange={onChoisir} className="sr-only" />
      {children}
    </label>
  )
}
