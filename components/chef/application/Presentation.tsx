import { ArrowDown, Check } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'

/* ─────────────────────────────────────────────────────────────────────────────
   Ce que lit un futur batch cooker avant de candidater, et ce que lit un moteur
   (la page ne servait que « Chargement », 30/12). Rien ici ne promet de revenu.
   ───────────────────────────────────────────────────────────────────────────── */

const BLOCS = [
  {
    titre: 'Ce que vous décidez',
    points: ['Vos plats et vos menus', 'Vos formules et vos prix', 'Vos jours, vos horaires et votre secteur'],
  },
  {
    titre: 'Ce que nous prenons en charge',
    points: ['Une vitrine publique à votre nom', 'La réservation et le paiement', 'La facturation et l’avance immédiate'],
  },
]

export function Presentation() {
  return (
    <header className="mb-8 lg:mb-10">
      <h1 className="max-w-2xl font-display text-[30px] font-bold leading-[1.12] tracking-[-0.02em] text-navy [text-wrap:balance] lg:text-[42px]">
        Devenir batch cooker avec Lab’s Food
      </h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink-mid lg:text-lg">
        Vous allez chez des particuliers, près de chez vous, et vous cuisinez leurs repas de la semaine en une
        session. Vous restez indépendant, nous nous occupons du reste.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <a href="#candidature" className="btn btn-primary">
          Commencer ma candidature
          <ArrowDown className="h-4 w-4" aria-hidden />
        </a>
        <p className="text-sm text-ink-mid">Une dizaine de minutes. Réponse sous 48 h ouvrées.</p>
      </div>

      <div className="mt-8 grid gap-x-8 gap-y-6 border-t border-[var(--line)] pt-7 sm:grid-cols-3">
        {BLOCS.map((b) => (
          <Bloc key={b.titre} titre={b.titre} points={b.points} />
        ))}
        <Bloc
          titre="Ce qu’il vous faut"
          points={['Une pièce d’identité et le droit de travailler en France', 'Une déclaration services à la personne']}
          info={
            <InfoPopover label="La déclaration services à la personne">
              Elle permet à vos clients d’avoir 50 % de crédit d’impôt. Elle peut être à votre nom ou à celui de
              votre coopérative.
            </InfoPopover>
          }
        />
      </div>
    </header>
  )
}

function Bloc({ titre, points, info }: { titre: string; points: string[]; info?: React.ReactNode }) {
  return (
    <div>
      <h2 className="flex items-center gap-1.5 font-display text-lg font-bold text-navy">
        {titre}
        {info}
      </h2>
      <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-ink">
        {points.map((p) => (
          <li key={p} className="flex gap-2">
            <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-terra" aria-hidden />
            {p}
          </li>
        ))}
      </ul>
    </div>
  )
}

const ETAPES = [
  ['Vous candidatez', 'Votre espace s’ouvre avec l’adresse e-mail que vous donnez.'],
  ['Vous déposez vos pièces', 'Tout de suite ou plus tard, depuis « Mes documents ».'],
  ['Nous étudions votre dossier', 'Une réponse sous 48 h ouvrées.'],
  ['Votre vitrine est en ligne', 'Les clients de votre secteur peuvent vous réserver.'],
]

const QUESTIONS = [
  [
    'Faut-il déjà avoir une entreprise ?',
    'Non, vous pouvez candidater sans. La micro-entreprise est le statut le plus courant chez les batch cookers.',
  ],
  [
    'Quelles pièces préparer ?',
    'Votre pièce d’identité, votre justificatif d’immatriculation si vous avez une entreprise, et votre récépissé de déclaration services à la personne ou l’attestation de votre coopérative.',
  ],
  [
    'Et l’assurance et la formation hygiène ?',
    'L’attestation de responsabilité civile professionnelle et celle de formation hygiène (HACCP) peuvent être ajoutées plus tard.',
  ],
  [
    'Comment se passe une session ?',
    'Le client choisit ses plats et reçoit la liste de courses. Vous cuisinez chez lui, entre 2 h et 4 h selon le nombre de plats, puis vous rangez les plats au frigo et laissez la cuisine propre.',
  ],
]

/** Sous le formulaire : la suite, et les questions qui reviennent. */
export function ApresLaCandidature() {
  return (
    <div className="mt-12 space-y-12 lg:mt-16">
      <section>
        <h2 className="font-display text-2xl font-bold text-navy">De la candidature à la première session</h2>
        <ol className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre} className="border-t-2 border-amber pt-3">
              <p className="font-semibold text-navy">
                <span className="tabular-nums">{i + 1}. </span>
                {titre}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-mid">{texte}</p>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold text-navy">Vos questions</h2>
        <dl className="mt-5 grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {QUESTIONS.map(([q, r]) => (
            <div key={q}>
              <dt className="font-semibold text-navy">{q}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-ink-mid">{r}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
