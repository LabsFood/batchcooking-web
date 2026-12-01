'use client'

import { AlertTriangle, Check, ChevronDown } from 'lucide-react'
import type { StripeOnboardingGroup, StripeOnboardingProgress } from '@/lib/api/chef-money'

/* ─────────────────────────────────────────────────────────────────────────────
   Guider le batch cooker dans l'inscription Stripe.

   Une batch cookeuse est restée bloquée à l'entrée de Stripe : on lui demandait
   le code d'une application d'authentification qu'elle n'avait pas. Son adresse
   e-mail avait déjà un compte Stripe protégé ; Stripe lui demandait de s'y
   connecter. Rien ne le lui expliquait, ni avant ni au retour.

   - `StripeGuide` : avant le départ, ce que Stripe va demander, et ce cas-là.
   - `StripeProgress` : au retour, l'état réel du dossier, lu dans les exigences
     du compte Stripe (`onboarding` de `GET …/stripe-connect/status`).

   Les écrans Stripe ne sont pas cités mot pour mot (Stripe ne publie pas ses
   textes français) : on décrit ce que la personne voit.
   ───────────────────────────────────────────────────────────────────────────── */

const ETAPES: { titre: string; texte: string }[] = [
  {
    titre: 'Vous connecter.',
    texte:
      'Stripe vous demande une adresse e-mail et un numéro de mobile, puis vous envoie un code à 6 chiffres par SMS. C’est lui qui protège vos virements.',
  },
  { titre: 'Décrire votre activité.', texte: 'Statut (micro-entreprise ou société), SIRET, adresse.' },
  {
    titre: 'Prouver votre identité.',
    texte: 'Gardez une pièce d’identité à portée de main : Stripe peut la demander.',
  },
  { titre: 'Donner votre IBAN,', texte: 'le compte où arriveront vos virements.' },
  { titre: 'Relire et accepter', texte: 'les conditions de Stripe. Vous revenez ensuite ici.' },
]

/** Avant le départ vers Stripe : les étapes, et le cas du code d'application. */
export function StripeGuide() {
  return (
    <div className="mt-4">
      <p className="text-[13px] font-semibold text-navy">
        Ce qui vous attend chez Stripe (10 minutes environ)
      </p>
      <ol className="mt-3 space-y-2.5">
        {ETAPES.map((e, i) => (
          <li key={e.titre} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-mid">
            <span
              aria-hidden
              className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-line-strong bg-cream-soft text-[11px] font-bold text-navy"
            >
              {i + 1}
            </span>
            <span>
              <strong className="font-semibold text-navy">{e.titre}</strong> {e.texte}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-[12px] leading-relaxed text-ink-soft">
        Vous pouvez vous arrêter en route : votre saisie est gardée, reprenez avec le même bouton.
      </p>
      <CodeApplication />
    </div>
  )
}

/** Le cas qui a bloqué : l'e-mail saisi a déjà un compte Stripe protégé par une app. */
export function CodeApplication({ ouvert = false }: { ouvert?: boolean }) {
  return (
    <details
      open={ouvert}
      className="group mt-3 rounded-2xl border border-line-strong bg-cream px-4 py-3"
    >
      <summary className="flex cursor-pointer list-none items-start gap-2 text-[13px] font-semibold text-navy">
        <ChevronDown
          className="mt-0.5 h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden
        />
        Stripe vous demande le code d’une application d’authentification ?
      </summary>
      <div className="mt-2 space-y-2 text-[12.5px] leading-relaxed text-ink-mid">
        <p>
          C’est que l’adresse e-mail saisie a{' '}
          <strong className="text-navy">déjà un compte Stripe</strong> (une ancienne boutique,
          une autre plateforme…), protégé par une application comme Google Authenticator.
          Stripe vous demande alors de vous connecter à ce compte. Ce n’est pas un blocage de
          Lab’s Food, et votre dossier n’est pas refusé.
        </p>
        <p>Trois façons de continuer :</p>
        <ul className="space-y-1">
          <li>
            · <strong className="text-navy">Vous avez l’application</strong> : saisissez le code
            qu’elle affiche. Stripe pourra reprendre les informations déjà connues.
          </li>
          <li>
            · <strong className="text-navy">Vous ne l’avez plus</strong> : passez par le lien de
            récupération proposé sur cet écran Stripe (codes de secours ou vérification par
            e-mail).
          </li>
          <li>
            · <strong className="text-navy">Vous préférez repartir de zéro</strong> : revenez en
            arrière sur l’écran de connexion Stripe et saisissez une autre adresse e-mail.
          </li>
        </ul>
        <p>
          Bloqué quand même ? Écrivez-nous à{' '}
          <a href="mailto:contact@labsfood.fr" className="font-semibold text-navy underline">
            contact@labsfood.fr
          </a>
          , on regarde avec vous.
        </p>
      </div>
    </details>
  )
}

const GROUPES: { id: StripeOnboardingGroup; label: string; erreur: string }[] = [
  {
    id: 'business',
    label: 'Votre activité (statut, SIRET, adresse)',
    erreur: 'Stripe n’a pas pu valider les informations de votre activité.',
  },
  {
    id: 'identity',
    label: 'Votre identité',
    erreur: 'Stripe n’a pas pu vérifier votre identité avec les informations saisies.',
  },
  {
    id: 'bank_account',
    label: 'Votre IBAN',
    erreur: 'Stripe n’a pas pu valider ce compte bancaire.',
  },
  {
    id: 'terms',
    label: 'Accepter les conditions de Stripe',
    erreur: 'Les conditions de Stripe sont à accepter de nouveau.',
  },
]

/** L'état du dossier, et ce qui manque encore. Rien tant qu'aucun compte n'existe. */
export function StripeProgress({
  progress,
  expire = false,
}: {
  progress: StripeOnboardingProgress
  /** Retour par `refresh_url` : on rouvre un lien neuf, autant le dire. */
  expire?: boolean
}) {
  if (expire) {
    return (
      <Encart ton="ambre" titre="Le lien Stripe avait expiré">
        Par sécurité, un lien Stripe ne sert qu’une fois et expire vite. On vous en ouvre un
        nouveau…
      </Encart>
    )
  }
  const { state, missing, withErrors } = progress
  if (state === 'none' || state === 'active') return null
  if (state === 'verifying') {
    return (
      <Encart ton="doux" titre="Dossier envoyé, Stripe le vérifie">
        Rien à faire pour l’instant. Cela prend en général quelques minutes, parfois plus. Vous
        recevrez un e-mail si Stripe a besoin d’autre chose.
      </Encart>
    )
  }
  if (state === 'not_started') {
    return (
      <>
        <Encart ton="ambre" titre="Votre dossier Stripe n’est pas encore commencé">
          Le formulaire Stripe n’a pas été rempli. Si Stripe vous a demandé un code que vous
          n’avez pas, ouvrez « Stripe vous demande le code d’une application
          d’authentification ? » juste en dessous.
        </Encart>
        <CodeApplication />
      </>
    )
  }
  return (
    <>
      <Encart ton="ambre" titre="Votre dossier Stripe n’est pas terminé">
        Reprenez-le là où vous l’avez laissé : ce que vous avez déjà saisi est gardé.
      </Encart>
      <p className="mt-4 text-[13px] font-semibold text-navy">Il reste à fournir à Stripe</p>
      <ul className="mt-2 space-y-2">
        {GROUPES.map((g) => {
          const manque = missing.includes(g.id)
          const erreur = withErrors.includes(g.id)
          return (
            <li key={g.id} className="flex gap-2.5 text-[13px] leading-snug text-ink-mid">
              {manque ? (
                <span
                  aria-label="À fournir"
                  className="mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-amber bg-white text-[11px] font-bold text-amber-ink"
                >
                  !
                </span>
              ) : (
                <span
                  aria-label="Fourni"
                  className="mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-mint text-mint-ink"
                >
                  <Check className="h-3 w-3" aria-hidden />
                </span>
              )}
              <span>
                {manque ? <strong className="font-semibold text-navy">{g.label}</strong> : g.label}
                {erreur && <> : {g.erreur}</>}
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** Avertissement tant que les virements ne sont pas activés, vert une fois validé. */
export function StripeVirementsLigne({ actifs }: { actifs: boolean }) {
  if (actifs) {
    return (
      <p className="mt-2 flex items-start gap-2 rounded-xl bg-mint px-3 py-2 text-[12px] font-semibold leading-relaxed text-mint-ink">
        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Stripe a validé votre dossier : vos prestations réglées par carte vous sont versées sur
        votre IBAN.
      </p>
    )
  }
  return (
    <p className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-amber-deep">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      Tant que Stripe n’a pas validé votre dossier, vos prestations sont encaissées mais rien ne
      vous est versé.
    </p>
  )
}

function Encart({
  ton,
  titre,
  children,
}: {
  ton: 'ambre' | 'doux'
  titre: string
  children: React.ReactNode
}) {
  return (
    <div
      role="status"
      className={
        'mt-4 rounded-2xl px-4 py-3 text-[13px] leading-relaxed ' +
        (ton === 'ambre' ? 'bg-amber-soft text-amber-ink' : 'bg-cream-soft text-ink-mid')
      }
    >
      <p className="font-bold">{titre}</p>
      <p className="mt-0.5">{children}</p>
    </div>
  )
}
