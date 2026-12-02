/* ─────────────────────────────────────────────────────────────────────────────
   Les questions fréquentes, côté client.

   Ce n'est pas un mock : c'est du contenu éditorial, relu et validé par
   l'équipe. Il vit ici plutôt que dans `mock-data.ts` pour que personne ne le
   remplace un jour par un appel d'API en faisant le ménage des faux jeux de
   données.

   Le texte suit le document « FAQ client » de l'équipe (décembre 2026) :
   vingt-cinq questions, rangées dans l'ordre où un client se les pose. On y a
   gardé les sources légales (Légifrance, BOFiP, Urssaf) et la question sur le
   contrôle des avis, obligatoire (art. D. 111-19 du Code de la consommation)
   et liée depuis le « ? » des avis. Les ancres des questions reprises gardent
   leur ancien id.

   Deux usages, une seule source :
   - la page `/faq` déroule tout, section par section ;
   - la page d'accueil n'en montre qu'une poignée, choisie dans `FAQ_ACCUEIL`.

   Une réponse peut porter un texte, une liste, un mot de la fin, un encadré
   « bon à savoir » et un petit tableau. Tout est optionnel : la plupart des
   réponses sont une phrase, et c'est très bien.
   ───────────────────────────────────────────────────────────────────────────── */

import { SOURCES } from './sources'
import type { FAQSource } from './types'

export interface FaqReponse {
  /** Le corps de la réponse. */
  texte?: string
  /** Une énumération, quand la réponse est une liste de choses. */
  liste?: string[]
  /** Ce qui vient après la liste. */
  apres?: string
  /** Une mise en garde ou une précision utile, détachée du reste. */
  note?: string
  /** Un tableau de comparaison — rare, et c'est tant mieux. */
  tableau?: { entetes: string[]; lignes: string[][] }
}

export interface FaqQuestion {
  id: string
  question: string
  reponse: FaqReponse
  /** Textes de loi et pages officielles, affichés en lien sous la réponse. */
  sources?: readonly FAQSource[]
  /** Le guide du blog qui développe les nuances de la réponse. */
  guide?: FaqGuide
}

/** Un guide de blog.labsfood.fr, par son slug (`src/content/guides/<slug>.md`). */
export interface FaqGuide {
  slug: string
  titre: string
}

export const BLOG_GUIDES = 'https://blog.labsfood.fr/guides/'

const GUIDES = {
  batchCooking: {
    slug: 'batch-cooking-a-domicile',
    titre: 'Batch cooking à domicile : comment ça marche, combien ça coûte, pour qui',
  },
  creditImpot: {
    slug: 'credit-impot-cuisinier-a-domicile',
    titre: 'Crédit d’impôt de 50 % : qui y a droit et combien vous payez vraiment',
  },
  avanceImmediate: {
    slug: 'avance-immediate-urssaf',
    titre: 'Avance immédiate Urssaf : payer moitié prix tout de suite, pas à pas',
  },
} satisfies Record<string, FaqGuide>

export interface FaqSection {
  id: string
  titre: string
  questions: FaqQuestion[]
}

export const FAQ_SECTIONS: FaqSection[] = [
  {
    id: 'decouvrir',
    titre: 'Découvrir',
    questions: [
      {
        id: 'cest-quoi-le-batch-cooking',
        guide: GUIDES.batchCooking,
        question: 'C’est quoi, le batch cooking à domicile ?',
        reponse: {
          texte:
            'Un batch cooker vient chez vous et cuisine vos repas de la semaine en une seule fois. Il range les plats au frigo et laisse la cuisine propre. Le soir, vous n’avez plus qu’à réchauffer.',
        },
      },
      {
        id: 'difference-traiteur',
        question: 'Quelle différence avec un traiteur ou une livraison de repas ?',
        reponse: {
          texte:
            'Tout est cuisiné chez vous, avec des produits frais, et le menu est fait pour vous. Et comme c’est un service à la personne, la moitié du prix vous est rendue.',
        },
      },
      {
        id: 'qui-sont-ils',
        question: 'Qui sont les batch cookers ?',
        reponse: {
          texte:
            'Des cuisiniers vérifiés et assurés. Chacun a sa carte, ses prix et ses avis clients : vous choisissez celui qui vous plaît.',
        },
      },
      {
        id: 'disponible-dans-ma-ville',
        question: 'Est-ce disponible près de chez moi ?',
        reponse: {
          texte:
            'Indiquez votre code postal pour voir les batch cookers qui se déplacent chez vous. Personne pour l’instant ? Écrivez-nous, on vous prévient dès qu’il y en a un.',
        },
      },
    ],
  },

  {
    id: 'prix',
    titre: 'Prix et crédit d’impôt',
    questions: [
      {
        id: 'combien-ca-coute',
        guide: GUIDES.batchCooking,
        question: 'Combien ça coûte ?',
        reponse: {
          texte:
            'Chaque batch cooker fixe ses prix, affichés sur sa carte. Avec le crédit d’impôt, vous ne payez que la moitié : une session à 100 € vous revient à 50 €. À Monaco, le crédit d’impôt ne s’applique pas : voir la question plus bas.',
          apres:
            'Les ingrédients sont en plus. Le compte est gratuit et nous ne prenons aucun frais de service.',
        },
      },
      {
        id: 'credit-dimpot',
        guide: GUIDES.creditImpot,
        sources: [SOURCES.cgi199sexdecies, SOURCES.codeTravailD7231, SOURCES.bofipRepas],
        question: 'Ai-je droit au crédit d’impôt de 50 % ?',
        reponse: {
          texte:
            'Oui. Le batch cooking à domicile est un service à la personne : la moitié du prix de la session vous est rendue, même si vous ne payez pas d’impôt. Le crédit ne porte pas sur les ingrédients. Votre attestation fiscale est dans votre espace client chaque année.',
        },
      },
      {
        id: 'monaco',
        question: 'J’habite à Monaco. Ai-je droit au crédit d’impôt ?',
        reponse: {
          texte:
            'Non. Le crédit d’impôt et l’avance immédiate dépendent de l’impôt français, et la session doit avoir lieu en France. À Monaco, vous payez le prix complet, celui affiché avant déduction sur la carte. Le service, lui, est exactement le même.',
        },
      },
      {
        id: 'avance-immediate',
        guide: GUIDES.avanceImmediate,
        sources: [SOURCES.urssafAvanceImmediate, SOURCES.servicePublic],
        question: 'Dois-je avancer l’argent ?',
        reponse: {
          texte:
            'Non. Avec l’avance immédiate de l’Urssaf, vous ne payez que votre moitié tout de suite. C’est gratuit : nous vous inscrivons à votre première réservation, puis vous activez votre espace avec l’e-mail reçu de l’Urssaf. Il faut être domicilié en France et avoir déjà déclaré ses revenus une fois : ce n’est donc pas possible depuis Monaco.',
        },
      },
      {
        id: 'moyens-de-paiement',
        question: 'Comment et quand est-ce que je paie ?',
        reponse: {
          texte:
            'Par carte, en ligne, sur un espace sécurisé. Certains batch cookers acceptent aussi le e-CESU (pas les titres papier, et pas à Monaco) : c’est indiqué sur leur vitrine.',
          apres:
            'Votre carte bancaire est enregistrée à la réservation. La session est prélevée à la fin, ou dès que le batch cooker accepte si vous réservez moins de 48 h avant. Si votre batch cooker fait les courses, une empreinte du budget courses est posée 48 h avant la session, puis seul le montant du ticket est prélevé.',
        },
      },
    ],
  },

  {
    id: 'reserver',
    titre: 'Réserver',
    questions: [
      {
        id: 'comment-reserver',
        question: 'Comment réserver ?',
        reponse: {
          liste: [
            'Choisissez votre batch cooker et une de ses formules.',
            'Choisissez vos plats, la date et le créneau.',
            'Indiquez vos allergies et qui fait les courses.',
            'Envoyez votre demande : il la confirme sous 48 h.',
          ],
          apres:
            'Réservez au moins 3 jours à l’avance, c’est plus confortable pour préparer le menu ensemble.',
        },
      },
      {
        id: 'demande-sur-mesure',
        question: 'Aucune carte ne me plaît, ou j’ai une demande précise. Que faire ?',
        reponse: {
          texte:
            'Faites une demande sur-mesure. Vous écrivez ce que vous aimeriez manger, vos allergies et votre budget, et les batch cookers disponibles vous répondent avec une proposition et un prix.',
          apres:
            'Le bouton est sur la page des cartes, et dans la carte de chaque batch cooker pour écrire à l’un d’eux en particulier.',
        },
      },
      {
        id: 'une-seule-fois',
        question: 'Puis-je essayer une seule fois ?',
        reponse: {
          texte:
            'Oui, sans engagement. Si ça vous plaît, vous pouvez ensuite revenir chaque semaine, toutes les deux semaines ou une fois par mois, avec le même batch cooker.',
        },
      },
      {
        id: 'parler-avant',
        question: 'Puis-je parler au batch cooker avant de réserver ?',
        reponse: {
          texte:
            'Oui, en lui faisant une demande sur-mesure : la messagerie s’ouvre avec lui dès votre demande. Vos échanges restent au même endroit.',
        },
      },
    ],
  },

  {
    id: 'repas',
    titre: 'Vos repas',
    questions: [
      {
        id: 'choisir-mes-recettes',
        question: 'Qui choisit les plats ?',
        reponse: {
          texte:
            'Vous, dans la carte de votre batch cooker. Vous avez une idée précise, un plat préféré, une recette de famille ? Passez par la demande sur-mesure : il vous dit si c’est faisable dans le temps prévu.',
        },
      },
      {
        id: 'combien-de-plats',
        question: 'Combien de plats, et pour combien de jours ?',
        reponse: {
          texte:
            'Cela dépend de la formule et du nombre de personnes. Tout est indiqué avant de réserver, par exemple 4 recettes pour 4 personnes. Les plats se gardent 3 à 4 jours au frigo, les autres se congèlent. Vous recevez une fiche pour conserver et réchauffer.',
        },
      },
      {
        id: 'allergies',
        question: 'J’ai une allergie ou un régime particulier. Comment faire ?',
        reponse: {
          texte:
            'Indiquez-le dans votre compte avant de réserver : les plats concernés vous sont signalés, vous décidez de les garder ou non, et votre batch cooker est prévenu. Chaque carte indique les régimes qu’il maîtrise.',
          apres:
            'Beaucoup de contraintes ? La demande sur-mesure est faite pour ça : le menu est construit autour de vous.',
          note: 'la cuisine se fait chez vous, avec vos ustensiles. L’absence de traces ne peut donc pas être garantie. En cas d’allergie sévère, parlez-en avant de réserver.',
        },
      },
      {
        id: 'enfants',
        question: 'Cuisinez-vous pour les enfants et les bébés ?',
        reponse: {
          texte:
            'Oui. Indiquez leur âge : les portions, les textures et l’assaisonnement sont adaptés.',
        },
      },
    ],
  },

  {
    id: 'jour-j',
    titre: 'Les courses et le jour de la session',
    questions: [
      {
        id: 'qui-fait-les-courses',
        question: 'Qui fait les courses, et comment je les paie ?',
        reponse: {
          texte: 'C’est vous qui choisissez.',
          liste: [
            'Vous les faites : vous recevez la liste, rangée par rayon, avec les quantités.',
            'Votre batch cooker les fait : il achète juste avant de venir et dépose le ticket de caisse sur le site. Vous remboursez le montant du ticket en ligne, frais de paiement compris, affichés avant que vous validiez.',
          ],
          apres: 'Vous avez déjà des ingrédients ? Prévenez le batch cooker.',
        },
      },
      {
        id: 'ce-quil-faut-prevoir',
        guide: GUIDES.batchCooking,
        question: 'De quoi le batch cooker a-t-il besoin chez moi ?',
        reponse: {
          texte:
            'De votre cuisine telle qu’elle est : des plaques, un four, de la place au frigo, des casseroles et un plan de travail dégagé. Prévoyez aussi des boîtes, en verre de préférence. S’il manque quelque chose, il vous prévient avant.',
        },
      },
      {
        id: 'duree',
        question: 'Combien de temps dure une session ? Dois-je être là ?',
        reponse: {
          texte:
            'Entre 2 h et 4 h selon le nombre de plats et de personnes. La durée est indiquée à la réservation.',
          apres:
            'Votre présence n’est pas obligatoire. La première fois, mieux vaut être là pour montrer votre cuisine.',
        },
      },
      {
        id: 'cuisine-propre',
        question: 'Ma cuisine sera-t-elle propre après ?',
        reponse: {
          texte:
            'Oui, c’est compris dans le prix. Il lave ce qu’il a utilisé, nettoie le plan de travail et les plaques, et range les plats dans votre frigo.',
        },
      },
    ],
  },

  {
    id: 'annulation',
    titre: 'Changer, annuler, un souci',
    questions: [
      {
        id: 'conditions-annulation',
        question: 'Puis-je modifier ou annuler ma réservation ?',
        reponse: {
          texte: 'Oui, depuis votre espace client.',
          liste: [
            'Plus de 48 h avant : c’est gratuit.',
            'Entre 48 h et 24 h avant : 50 % du prix de la session.',
            'Moins de 24 h avant, ou si vous êtes absent : 100 % du prix de la session.',
          ],
          apres: 'Les courses déjà achetées restent à votre charge et vous sont remises.',
          note: 'vous avez aussi 14 jours après la confirmation pour vous rétracter sans frais. Tant que ce délai court, il passe avant ce barème.',
        },
      },
      {
        id: 'annulation-batch-cooker',
        question: 'Et si c’est le batch cooker qui annule, ou s’il est en retard ?',
        reponse: {
          texte:
            'Vous êtes remboursé en totalité et nous vous aidons à trouver une autre date ou un autre batch cooker.',
          apres:
            'S’il annule moins de 48 h avant, vous recevez en plus une indemnité : 50 % du prix de la session entre 48 h et 24 h avant, 100 % à moins de 24 h. Un retard de plus de 30 minutes sans votre accord compte comme une annulation à moins de 24 h.',
        },
      },
      {
        id: 'insatisfaction',
        question: 'Un problème, de la casse, pas satisfait ?',
        reponse: {
          texte:
            'Parlez-en d’abord à votre batch cooker : la plupart des soucis se règlent simplement. Sinon, écrivez-nous dans les 48 h à contact@labsfood.fr. Chaque batch cooker est assuré. Après chaque session, vous pouvez aussi laisser un avis.',
        },
      },
      {
        id: 'avis-controles',
        question: 'Comment les avis sont-ils contrôlés ?',
        reponse: {
          texte:
            'Chaque avis affiché sur un batch cooker porte la mention « Avis vérifié » : il vient d’un client dont la prestation a été réservée et payée sur Lab’s Food. Voici comment nous les traitons.',
          liste: [
            'Qui peut écrire : seul le client de la prestation, une fois, dans les 30 jours qui suivent. Nous l’y invitons par e-mail le lendemain, et le lui rappelons le dernier jour.',
            'Publication : immédiate, sans relecture préalable, avec le prénom du client, sa note, la date de la prestation et son commentaire s’il en a écrit un. Un avis publié ne se modifie plus.',
            'Contrepartie : aucune. Un avis n’est jamais rémunéré ni récompensé, et le batch cooker ne choisit pas qui il invite.',
            'Ordre : du plus récent au plus ancien, jamais trié selon la note. La note moyenne s’affiche à partir de 3 avis et tient compte de tous les avis publiés.',
            'Réponse : le batch cooker peut répondre une fois, publiquement, sous l’avis.',
            'Retrait : ni le batch cooker ni Lab’s Food ne suppriment un avis parce qu’il est négatif. Un avis signalé reste en ligne pendant l’examen. Il n’est masqué que s’il est manifestement illicite, diffamatoire, injurieux, s’il contient des données personnelles ou s’il ne concerne pas la prestation. Son auteur reçoit alors le motif par e-mail.',
          ],
          apres:
            'Si votre avis a été masqué et que vous pensez que c’est une erreur, répondez à l’e-mail qui vous l’annonce : nous réexaminons la décision.',
        },
        sources: [SOURCES.consoAvisEnLigne],
      },
      {
        id: 'donnees-personnelles',
        question: 'Que faites-vous de mes données ?',
        reponse: {
          texte:
            'Elles servent uniquement à organiser vos sessions et ne sont jamais vendues. Vos allergies ne sont enregistrées qu’avec votre accord, que vous pouvez retirer à tout moment.',
        },
      },
    ],
  },
]

/**
 * Les questions posées en premier, sur la page d'accueil.
 *
 * Six, pas trente : un visiteur qui découvre le service veut savoir ce que
 * c'est, ce que ça coûte vraiment et ce qu'on attend de lui. Le reste
 * l'attend sur `/faq`.
 */
export const FAQ_ACCUEIL = [
  'cest-quoi-le-batch-cooking',
  'difference-traiteur',
  'credit-dimpot',
  'qui-fait-les-courses',
  'ce-quil-faut-prevoir',
  'cuisine-propre',
]

/** Toutes les questions à plat — pratique pour en retrouver une par son id. */
export const FAQ_TOUTES: FaqQuestion[] = FAQ_SECTIONS.flatMap((s) => s.questions)

export const questionsAccueil = (): FaqQuestion[] =>
  FAQ_ACCUEIL.map((id) => FAQ_TOUTES.find((q) => q.id === id)).filter(
    (q): q is FaqQuestion => Boolean(q),
  )
