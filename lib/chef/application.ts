import { codePropre } from '@/lib/codes'
import { z } from 'zod'
import { isValidE164 } from '@/lib/phone'
import { texteStatut } from '@/lib/reason-codes'
import { regionLabel, type City } from './regions'

/* ─────────────────────────────────────────────────────────────────────────────
   Candidature batch cooker — schéma, référentiels et payload.

   Le formulaire valide étape par étape (un schéma zod par étape), puis part
   sur `POST /chef-applications`.

   L'API n'accepte que les réponses écrites : **aucune pièce ne s'envoie ici**,
   et un champ inconnu dans le corps fait échouer la requête. C'est elle qui
   calcule la liste des pièces à fournir, d'après les réponses, et qui la
   renvoie. Le candidat les déposera dans son espace, via le lien reçu par
   email — cf. docs/api/FLOW-01.
   ───────────────────────────────────────────────────────────────────────────── */

// ── Référentiels ────────────────────────────────────────────────────────────

export const WORK_STATUSES = [
  { id: 'eu-citizen', label: 'Ressortissant français ou de l’Union européenne' },
  { id: 'residence-permit', label: 'Titre de séjour autorisant à travailler' },
  { id: 'renewal-pending', label: 'Titre de séjour en cours de renouvellement' },
  { id: 'other', label: 'Autre situation' },
] as const

export type WorkStatus = (typeof WORK_STATUSES)[number]['id']

/*
 * Trois statuts seulement : le candidat n'a pas à qualifier sa forme juridique
 * au détail près, l'extrait Kbis le dira. « not-registered » reste l'identifiant
 * technique du cas sans entreprise : c'est lui qui rend le SIRET facultatif.
 */
export const LEGAL_FORMS = [
  { id: 'micro', label: 'Micro ou auto-entrepreneur', hint: 'Le statut le plus courant chez les batch cookers' },
  { id: 'other-company', label: 'Autre forme d’entreprise', hint: 'EI, EURL, SASU, SAS…' },
  { id: 'not-registered', label: 'Je n’ai pas d’entreprise', hint: 'Vous pouvez candidater dès maintenant' },
] as const

export type LegalForm = (typeof LEGAL_FORMS)[number]['id']

export const labelOf = <T extends { id: string; label: string }>(list: readonly T[], id: string) =>
  list.find((o) => o.id === id)?.label ?? id

// ── Pièces justificatives ───────────────────────────────────────────────────

export interface DocRequirement {
  id: string
  label: string
  hint: string
  /** Pièce attendue pour instruire le dossier (sinon : facultative). */
  required: boolean
}

export const ACCEPTED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const
export const ACCEPTED_EXT = '.pdf,.jpg,.jpeg,.png,.webp'
export const MAX_FILE_MB = 10

/** Vérifie un fichier avant de l'accepter. Renvoie un message d'erreur, ou null. */
export function checkFile(file: File): string | null {
  if (!(ACCEPTED_MIME as readonly string[]).includes(file.type)) {
    return 'Format non accepté. Déposez un PDF, un JPG, un PNG ou un WebP.'
  }
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    return `Fichier trop lourd (${formatSize(file.size)}). La limite est de ${MAX_FILE_MB} Mo.`
  }
  if (file.size === 0) return 'Ce fichier est vide.'
  return null
}

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} Ko`
    : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`

/**
 * Pièces demandées d'après les réponses. Celles qui découlent de la situation
 * déclarée apparaissent dès le choix de l'option, mais restent facultatives à
 * l'envoi : la candidature ne doit pas se bloquer sur un papier manquant.
 */
export function requiredDocuments(v: {
  workStatus?: WorkStatus
  legalForm?: LegalForm
  sapDeclared?: string
  sapCooperative?: string
}): DocRequirement[] {
  const docs: DocRequirement[] = [
    {
      id: 'identity',
      label: 'Pièce d’identité',
      hint: 'Carte d’identité ou passeport en cours de validité, recto et verso.',
      required: true,
    },
  ]

  if (v.workStatus === 'residence-permit') {
    docs.push({
      id: 'residence-permit',
      label: 'Titre de séjour',
      hint: 'Recto et verso, mention de l’autorisation de travail visible. Vous pourrez l’ajouter plus tard.',
      required: false,
    })
  }
  if (v.workStatus === 'renewal-pending') {
    docs.push({
      id: 'renewal-receipt',
      label: 'Récépissé de demande de renouvellement',
      hint: 'Délivré par la préfecture, avec l’autorisation de travail. Vous pourrez l’ajouter plus tard.',
      required: false,
    })
  }
  if (v.workStatus === 'other') {
    docs.push({
      id: 'status-proof',
      label: 'Justificatif de votre situation',
      hint: 'Tout document qui permet d’étudier votre dossier. Vous pourrez l’ajouter plus tard.',
      required: false,
    })
  }
  if (v.legalForm && v.legalForm !== 'not-registered') {
    docs.push({
      id: 'registration',
      label: 'Justificatif d’immatriculation',
      hint: 'Avis de situation SIRENE ou extrait Kbis de moins de 3 mois.',
      required: true,
    })
  }
  if (v.sapDeclared === 'yes') {
    docs.push({
      id: 'sap-declaration',
      label: 'Récépissé de déclaration SAP',
      hint: 'Délivré par la DREETS via NOVA, à votre nom ou à celui de votre entreprise.',
      required: true,
    })
  }
  if (v.sapDeclared === 'coop') {
    docs.push({
      id: 'sap-cooperative',
      label: 'Attestation de votre coopérative SAP',
      hint: 'Attestation d’adhésion délivrée par votre coopérative, avec son numéro de déclaration SAP.',
      required: true,
    })
  }

  docs.push(
    { id: 'rc-pro', label: 'Assurance responsabilité civile professionnelle', hint: 'Attestation de l’année en cours.', required: false },
    { id: 'haccp', label: 'Formation hygiène alimentaire (HACCP)', hint: 'Attestation de formation.', required: false },
    { id: 'ddpp', label: 'Récépissé de déclaration DDPP', hint: 'Déclaration d’activité alimentaire.', required: false },
  )

  return docs
}

// ── Validation ──────────────────────────────────────────────────────────────

/**
 * Code postal métropolitain : 01000 à 95999 (Corse incluse via 20xxx), et
 * 98000, Monaco, servi comme la France (02/12).
 */
const POSTCODE_METRO = /^(?:(?:0[1-9]|[1-8]\d|9[0-5])\d{3}|98000)$/

/** SIRET : 14 chiffres + clé de Luhn. */
export function isValidSiret(raw: string): boolean {
  const s = raw.replace(/\s/g, '')
  if (!/^\d{14}$/.test(s)) return false
  let sum = 0
  for (let i = 0; i < 14; i++) {
    let n = Number(s[13 - i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return sum % 10 === 0
}

// L'API exige le code INSEE sur chaque commune : une zone qui en manque une
// fait échouer toute la candidature.
const citySchema = z.object({
  name: z.string(),
  dept: z.string(),
  insee: z.string().min(1),
})

export const zoneSchema = z.object({
  regionCode: z.string(),
  /** true : toute la région. false : seulement les villes listées. */
  wholeRegion: z.boolean(),
  cities: z.array(citySchema),
})

export type Zone = z.infer<typeof zoneSchema>

/*
 * Un schéma par étape : un `superRefine` sur un objet zod ne s'exécute que si
 * tous ses champs passent. Avec un schéma unique, les règles conditionnelles
 * (« Autre » → précision, SIRET, n° SAP) resteraient muettes tant que les
 * étapes suivantes sont vides.
 */

const identitySchema = z.object({
  firstName: z.string().trim().min(2, 'Indiquez votre prénom.'),
  lastName: z.string().trim().min(2, 'Indiquez votre nom.'),
  email: z.string().trim().min(1, 'Indiquez votre email.').email('Cet email ne semble pas valide.'),
  /*
   * Le champ porte déjà le E.164 : c'est `PhoneField` qui compose l'indicatif
   * et le numéro. L'API n'impose aucun pays — vérifié le 06/10, une
   * candidature avec +34, +1 ou +237 ne se fait reprocher que son code postal.
   * Seule l'adresse doit être en France métropolitaine ou à Monaco.
   */
  phone: z
    .string()
    .trim()
    .min(1, 'Indiquez votre téléphone.')
    .refine(isValidE164, 'Ce numéro ne semble pas complet.'),
  street: z.string().trim().min(4, 'Indiquez votre adresse.'),
  addressLine2: z.string().trim().optional(),
  postcode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Le code postal compte 5 chiffres.')
    .regex(POSTCODE_METRO, 'Nous intervenons en France métropolitaine et à Monaco uniquement.'),
  city: z.string().trim().min(2, 'Indiquez votre ville.'),
})

const zonesSchema = z
  .object({ zones: z.array(zoneSchema).min(1, 'Choisissez au moins une région ou une ville.') })
  .superRefine((v, ctx) => {
    for (const zone of v.zones) {
      if (!zone.wholeRegion && zone.cities.length === 0) {
        ctx.addIssue({
          path: ['zones'],
          code: 'custom',
          message: `Choisissez au moins une ville en ${regionLabel(zone.regionCode)}, ou toute la région.`,
        })
      }
    }
  })

const statusSchema = z
  .object({
    workStatus: z.enum(['eu-citizen', 'residence-permit', 'renewal-pending', 'other'], {
      error: 'Choisissez votre situation.',
    }),
    workStatusOther: z.string().trim().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.workStatus === 'other' && (v.workStatusOther ?? '').trim().length < 10) {
      ctx.addIssue({
        path: ['workStatusOther'],
        code: 'custom',
        message: 'Précisez votre situation en quelques mots (10 caractères minimum).',
      })
    }
  })

/**
 * Ni déclaration SAP à son nom, ni coopérative déclarée qui le couvre : pas
 * d'embarquement pour l'instant. L'adresse de contact s'affiche en clair.
 */
export const NO_SAP_MESSAGE =
  'Sans déclaration de services à la personne, à votre nom ou par une coopérative, nous ne pouvons pas vous embarquer pour l’instant.'
export const NO_SAP_CONTACT_EMAIL = 'contact@labsfood.fr'
/** Le texte entier, pour un message d'erreur sans lien. */
export const NO_SAP_FULL = `${NO_SAP_MESSAGE} Écrivez-nous à ${NO_SAP_CONTACT_EMAIL} : nous vous expliquons comment l’obtenir.`

/**
 * Membre d'une coopérative SAP (08/12) : la coopérative n'est que le justificatif
 * de la déclaration, gardé au dossier. Lab’s Food facture, autofacture et verse
 * comme pour tous les batch cookers.
 */
export const COOP_ATTESTATION_HINT =
  'L’attestation de votre coopérative vous sera demandée à l’étape suivante : elle montre que vous en êtes membre et qu’elle est déclarée en services à la personne. Elle doit indiquer votre nom et son numéro de déclaration SAP.'
export const SAP_QUESTION_HINT =
  'La déclaration de services à la personne permet à vos clients d’avoir 50 % de crédit d’impôt. Elle peut être à votre nom ou à celui de votre coopérative.'
export const NO_SAP_BLOCKED_HINT =
  'Pour continuer, il vous faut une déclaration SAP à votre nom ou être membre d’une coopérative déclarée.'

const companySchema = z
  .object({
    legalForm: z.enum(['micro', 'other-company', 'not-registered'], {
      error: 'Choisissez votre statut.',
    }),
    siret: z.string().optional(),
    /** « Avez-vous une déclaration SAP ? » : 'yes' | 'coop' | 'no', '' sans réponse. */
    sapDeclared: z.string(),
    sapNumber: z.string().optional(),
    /** Nom de la coopérative, avec 'coop'. */
    sapCooperative: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.legalForm !== 'not-registered') {
      const siret = (v.siret ?? '').replace(/\s/g, '')
      if (!siret) {
        ctx.addIssue({ path: ['siret'], code: 'custom', message: 'Indiquez votre numéro SIRET.' })
      } else if (!isValidSiret(siret)) {
        ctx.addIssue({
          path: ['siret'],
          code: 'custom',
          message: 'Ce SIRET n’est pas valide. Il compte 14 chiffres : vérifiez la saisie.',
        })
      }
    }
    if (!['yes', 'coop', 'no'].includes(v.sapDeclared)) {
      ctx.addIssue({ path: ['sapDeclared'], code: 'custom', message: 'Répondez à cette question.' })
    }
    if (v.sapDeclared === 'yes' && !/^SAP\d{9}$/i.test((v.sapNumber ?? '').replace(/\s/g, ''))) {
      ctx.addIssue({
        path: ['sapNumber'],
        code: 'custom',
        message: 'Format attendu : SAP suivi des 9 chiffres du SIREN, par exemple SAP123456789.',
      })
    }
    if (v.sapDeclared === 'coop' && (v.sapCooperative ?? '').trim().length < 2) {
      ctx.addIssue({
        path: ['sapCooperative'],
        code: 'custom',
        message: 'Indiquez le nom de votre coopérative.',
      })
    }
    if (v.sapDeclared === 'no') {
      ctx.addIssue({ path: ['sapDeclared'], code: 'custom', message: NO_SAP_FULL })
    }
  })

const reviewSchema = z.object({
  consent: z.literal(true, {
    error: 'Cochez cette case pour envoyer votre candidature.',
  }),
})

export type ApplicationValues = z.infer<typeof identitySchema> &
  z.infer<typeof zonesSchema> &
  z.infer<typeof statusSchema> &
  z.infer<typeof companySchema> & { consent: boolean; referralCode?: string }

export type StepId = 'identity' | 'zones' | 'status' | 'company' | 'documents' | 'review'

/** Schéma de chaque étape. L'étape « Pièces » se valide au dépôt de chaque fichier. */
export const STEP_SCHEMAS: Record<StepId, z.ZodType | null> = {
  identity: identitySchema,
  zones: zonesSchema,
  status: statusSchema,
  company: companySchema,
  documents: null,
  review: reviewSchema,
}

export type FieldErrors = Partial<Record<keyof ApplicationValues, string>>

/** Valide une étape. Renvoie les erreurs par champ (vide si l'étape est valide). */
export function validateStep(step: StepId, values: ApplicationValues): FieldErrors {
  const schema = STEP_SCHEMAS[step]
  if (!schema) return {}
  const res = schema.safeParse(values)
  if (res.success) return {}
  const errors: FieldErrors = {}
  for (const issue of res.error.issues) {
    const key = issue.path[0] as keyof ApplicationValues
    if (key && !errors[key]) errors[key] = issue.message
  }
  return errors
}

export const DEFAULT_VALUES: ApplicationValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  street: '',
  addressLine2: '',
  postcode: '',
  city: '',
  zones: [],
  workStatus: undefined as unknown as WorkStatus,
  workStatusOther: '',
  legalForm: undefined as unknown as LegalForm,
  siret: '',
  sapDeclared: '',
  sapNumber: '',
  sapCooperative: '',
  referralCode: '',
  consent: false,
}

// ── Payload ─────────────────────────────────────────────────────────────────

export interface UploadedDoc {
  file: File
  /** URL locale pour l'aperçu, révoquée au retrait du fichier. */
  url: string
}

/** Corps JSON de `POST /chefs/applications` (partie `application` du multipart). */
export interface ApplicationPayload {
  identity: { firstName: string; lastName: string; email: string; phone: string }
  address: { street: string; line2: string | null; postcode: string; city: string; country: 'FR' }
  interventionZones: {
    regionCode: string
    regionLabel: string
    scope: 'region' | 'cities'
    cities: City[]
  }[]
  workAuthorization: { status: WorkStatus; details: string | null }
  company: {
    legalForm: LegalForm
    siret: string | null
    sap: {
      path: 'type-a' | 'type-b'
      declarationNumber: string | null
      cooperativeName?: string | null
    }
  }
  consent: { privacyPolicy: true; terms: true; acceptedAt: string }
  /** Le code d'un batch cooker déjà inscrit (parrainage, 23/12). */
  referralCode?: string
}


export function buildPayload(v: ApplicationValues, acceptedAt: string): ApplicationPayload {
  const registered = v.legalForm !== 'not-registered'
  return {
    identity: {
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      email: v.email.trim().toLowerCase(),
      phone: v.phone.trim(),
    },
    address: {
      street: v.street.trim(),
      line2: v.addressLine2?.trim() || null,
      postcode: v.postcode.trim(),
      city: v.city.trim(),
      country: 'FR',
    },
    interventionZones: v.zones.map((z0) => ({
      regionCode: z0.regionCode,
      regionLabel: regionLabel(z0.regionCode),
      scope: z0.wholeRegion ? 'region' : 'cities',
      cities: z0.wholeRegion ? [] : z0.cities,
    })),
    workAuthorization: {
      status: v.workStatus,
      details: v.workStatus === 'other' ? (v.workStatusOther ?? '').trim() : null,
    },
    company: {
      legalForm: v.legalForm,
      siret: registered ? (v.siret ?? '').replace(/\s/g, '') : null,
      // Déclaration à son nom (NOVA) ou coopérative qui le couvre ; « non » est bloqué avant l'envoi.
      sap:
        v.sapDeclared === 'coop'
          ? { path: 'type-b', declarationNumber: null, cooperativeName: (v.sapCooperative ?? '').trim() }
          : { path: 'type-a', declarationNumber: (v.sapNumber ?? '').replace(/\s/g, '').toUpperCase() },
    },
    consent: { privacyPolicy: true, terms: true, acceptedAt },
    ...(v.referralCode?.trim() ? { referralCode: codePropre(v.referralCode) } : {}),
  }
}

/**
 * L'inverse de `buildPayload` : les réponses déjà enregistrées redeviennent un
 * formulaire.
 *
 * Sert au redépôt après un refus. Refaire saisir dix minutes de formulaire à
 * quelqu'un dont on vient de refuser le dossier, pour corriger une ligne, est
 * le meilleur moyen de ne jamais le revoir.
 *
 * Ce qui manque reste vide plutôt que deviné : `consent` notamment, qui doit
 * être recoché — on ne consent pas une seconde fois par héritage.
 */
export function valuesFromAnswers(a: ApplicationAnswersLike): ApplicationValues {
  const zones: Zone[] = (a.interventionZones ?? []).map((z0) => ({
    regionCode: z0.regionCode ?? '',
    wholeRegion: z0.scope !== 'cities',
    cities: (z0.cities ?? []).flatMap((c) =>
      c.name && c.dept && c.insee
        ? [{ name: c.name, dept: c.dept, insee: c.insee }]
        : [],
    ),
  }))

  const sapPath = a.company?.sap?.path

  return {
    ...DEFAULT_VALUES,
    firstName: a.identity?.firstName ?? '',
    lastName: a.identity?.lastName ?? '',
    email: a.identity?.email ?? '',
    phone: a.identity?.phone ?? '',
    street: a.address?.street ?? '',
    addressLine2: a.address?.line2 ?? '',
    postcode: a.address?.postcode ?? '',
    city: a.address?.city ?? '',
    zones: zones.filter((z0) => z0.regionCode),
    workStatus: (a.workAuthorization?.status ?? undefined) as WorkStatus,
    workStatusOther: a.workAuthorization?.details ?? '',
    legalForm: (a.company?.legalForm ?? undefined) as LegalForm,
    siret: a.company?.siret ?? '',
    sapDeclared: sapPath === 'type-a' ? 'yes' : sapPath === 'type-b' ? 'coop' : '',
    sapNumber: sapPath === 'type-a' ? (a.company?.sap?.declarationNumber ?? '') : '',
    sapCooperative: sapPath === 'type-b' ? (a.company?.sap?.cooperativeName ?? '') : '',
    consent: false,
  }
}

/** Ce que `applicationAnswers()` rend — redit ici pour ne pas croiser les imports. */
export interface ApplicationAnswersLike {
  identity?: {
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
  }
  address?: {
    street?: string
    line2?: string | null
    postcode?: string
    city?: string
  }
  interventionZones?: {
    regionCode?: string
    scope?: 'region' | 'cities'
    cities?: { name?: string; dept?: string; insee?: string }[]
  }[]
  workAuthorization?: { status?: string; details?: string | null }
  company?: {
    legalForm?: string
    siret?: string | null
    sap?: { path?: string; declarationNumber?: string | null; cooperativeName?: string | null }
  }
}

/** Multipart envoyé à l'API : le JSON + un fichier par pièce (`documents[<type>]`). */
/** Pièce telle que l'API la décrit dans sa réponse. */
export interface ApplicationDocument {
  type: string
  label: string
  family: 'blocking' | 'conditional' | 'recommended'
  required: boolean
  status: string
}

/** Réponse de `POST /chef-applications`. */
export interface ApplicationCreated {
  id: string
  /** `null` tant que la candidature attend l'équipe (`status: held`). */
  reference: string | null
  /** `held` : reçue pendant une attaque de robots, sans compte ni e-mail pour l'instant. */
  status: string
  submittedAt: string
  documents: ApplicationDocument[]
}

/**
 * Erreur d'envoi, avec le code de l'API quand il y en a un. Le formulaire s'en
 * sert pour dire ce qui cloche au lieu d'un « échec » générique.
 */
export class ApplicationError extends Error {
  code: string
  status: number
  constructor(code: string, status: number, message: string) {
    super(message)
    this.name = 'ApplicationError'
    this.code = code
    this.status = status
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? ''

/*
 * L'API renvoie ses refus en anglais, préfixés du champ : « address.postcode
 * must be a metropolitan French postcode ». Le candidat n'a pas à lire ça.
 * On traduit ce qu'on connaît et on renvoie à l'étape concernée ; pour le
 * reste on garde le message brut, qui vaut mieux qu'un « échec » muet.
 */
const FIELD_MESSAGE: Record<string, string> = {
  'address.postcode': 'Nous intervenons en France métropolitaine et à Monaco uniquement : ce code postal n’est pas couvert.',
  'identity.email': 'Cet email ne semble pas valide.',
  'identity.phone': 'Ce numéro de téléphone ne semble pas valide.',
  'company.siret': 'Ce SIRET n’est pas valide. Il compte 14 chiffres : vérifiez la saisie.',
  'company.sap.declarationNumber': 'Le numéro de déclaration SAP ne correspond pas au format attendu.',
  'workAuthorization.details': 'Précisez votre situation en quelques mots.',
  interventionZones: 'Choisissez au moins une région ou une ville.',
}

/** Étape à rouvrir pour corriger, d'après le champ nommé par l'API. */
const FIELD_STEP: Record<string, StepId> = {
  identity: 'identity',
  address: 'identity',
  interventionZones: 'zones',
  workAuthorization: 'status',
  company: 'company',
  consent: 'review',
}

const fieldOf = (message: string): string => (message.trim().split(/\s+/)[0] ?? '').replace(/[:,]$/, '')

function validationMessage(message: string): string {
  const field = fieldOf(message)
  const known = FIELD_MESSAGE[field] ?? FIELD_MESSAGE[field.split('.')[0]]
  if (known) return known
  return 'Une réponse ne convient pas. Reprenez les étapes précédentes et vérifiez vos réponses.'
}

/** Étape à rouvrir après un refus, ou null si l'API ne nomme aucun champ. */
export function applicationErrorStep(e: unknown): StepId | null {
  if (!(e instanceof ApplicationError)) return null
  if (e.code === 'ADDRESS_CITY_MISMATCH') return 'identity'
  if (e.code === 'ZONE_CITY_UNKNOWN') return 'zones'
  if (e.code !== 'VALIDATION_FAILED') return null
  const root = fieldOf(e.message).split('.')[0]
  return FIELD_STEP[root] ?? null
}

/** `POST /chef-applications` — public, sans jeton. Crée aussi le compte. */
export async function submitApplication(
  payload: ApplicationPayload,
): Promise<ApplicationCreated> {
  if (!API_URL) {
    throw new ApplicationError('NO_API_URL', 0, '')
  }

  let res: Response
  try {
    res = await fetch(`${API_URL}/chef-applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApplicationError('NETWORK', 0, '')
  }

  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }

  if (!res.ok) {
    const b = body as { code?: string; message?: string | string[] } | null
    const message = Array.isArray(b?.message) ? b.message.join(' ') : (b?.message ?? '')
    throw new ApplicationError(b?.code ?? `HTTP_${res.status}`, res.status, message)
  }

  return body as ApplicationCreated
}

/**
 * Message adressé au candidat. On nomme ce qui cloche : une candidature
 * refusée sans raison lisible, c'est un dossier perdu.
 */
export function applicationErrorMessage(e: unknown): string {
  if (!(e instanceof ApplicationError)) {
    return 'L’envoi n’a pas abouti. Réessayez dans un instant : vos réponses sont conservées.'
  }
  switch (e.code) {
    case 'EMAIL_ALREADY_USED':
      return 'Cette adresse a déjà un compte Lab’s Food. Connectez-vous pour reprendre votre dossier, ou candidatez avec une autre adresse.'
    case 'VALIDATION_FAILED':
      return validationMessage(e.message)
    // Vérifiés par l'API contre la base officielle des communes (geo.api.gouv.fr).
    case 'ADDRESS_CITY_MISMATCH':
      return 'Cette ville ne correspond pas au code postal. Choisissez la commune dans la liste proposée.'
    case 'ZONE_CITY_UNKNOWN':
      return 'Une ville de vos zones n’est pas reconnue dans sa région. Retirez-la, puis retrouvez-la avec la recherche.'
    case 'GEO_UNAVAILABLE':
      return 'La vérification de l’adresse est momentanément indisponible. Réessayez dans quelques minutes : vos réponses sont conservées.'
    // Le code de parrainage : la candidature n'est pas envoyée, le champ se corrige ou se vide.
    case 'CODE_FORMAT':
    case 'CODE_NOT_VALID':
      return 'Ce code de parrainage n’est pas valable. Vérifiez-le, ou videz le champ pour envoyer votre candidature sans code.'
    case 'CODE_ATTEMPTS_BLOCKED':
      return 'Trop d’essais avec un code de parrainage. Réessayez dans 15 minutes, ou videz le champ pour envoyer votre candidature sans code.'
    case 'NETWORK':
      return 'L’envoi n’a pas abouti. Vérifiez votre connexion puis réessayez : vos réponses sont conservées.'
    case 'NO_API_URL':
      return 'Le service de candidature ne répond pas pour le moment. Réessayez dans quelques minutes : vos réponses sont conservées.'
    default:
      break
  }
  if (e.status === 429) {
    return 'Trop de candidatures envoyées depuis cette connexion. Réessayez dans une heure.'
  }
  if (e.status === 503) {
    return 'Le service de création de comptes est momentanément indisponible. Réessayez dans quelques minutes.'
  }
  return `${texteStatut(e.status)} Vos réponses sont conservées.`
}
