'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, FileText, Loader2, Lock, Upload } from 'lucide-react'

import { useToast } from '@/components/shared/Toaster'
import { fieldErrors } from '@/lib/api/client'
import { apiMessage } from '@/lib/api/messages'
import { ACCEPTED_MIME, checkFile } from '@/lib/api/chef-documents'
import {
  BANK_STATUS_LABEL,
  bicValide,
  groupeIban,
  ibanValide,
  useBankAccount,
  useBankAccountDocument,
  useSaveBankAccount,
  type BankAccountStatus,
} from '@/lib/api/bank-account'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   « RIB de mon entreprise » (MajorD 02/12), page Rémunération.

   La base de secours si le compte Stripe ne s'ouvre pas, et le compte des
   virements faits à la main (CESU, avance immédiate). En accordéon : repliée,
   la carte dit le compte (4 derniers chiffres) et son statut ; elle se referme
   sur un clic n'importe où ailleurs ou avec Échap. La saisie vit au-dessus du
   corps de l'accordéon : refermer ne perd rien, rien n'est enregistré sans le
   bouton.

   L'IBAN saisi part une fois vers l'API, qui le chiffre ; il ne revient jamais.
   Chaque nouveau RIB est revérifié par l'équipe avant tout virement.
   ───────────────────────────────────────────────────────────────────────────── */

const TON: Record<BankAccountStatus, string> = {
  missing: 'bg-amber-soft text-[#9A5B00]',
  pending: 'bg-amber-soft text-[#9A5B00]',
  verified: 'bg-mint text-mint-ink',
  rejected: 'bg-danger/10 text-danger',
}

const REFUS_CHAMP: Record<string, string> = {
  INVALID_IBAN: 'Cet IBAN n’est pas valide : vérifiez-le sur votre RIB.',
  IBAN_OUTSIDE_SEPA: 'Lab’s Food paie par virement SEPA : le compte doit être dans la zone SEPA.',
  INVALID_BIC: 'Un BIC fait 8 ou 11 caractères.',
  REQUIRED: 'À renseigner.',
}

interface Brouillon {
  holderName: string
  iban: string
  bic: string
  file: File | null
}

const VIDE: Brouillon = { holderName: '', iban: '', bic: '', file: null }

export default function RibCard() {
  const toast = useToast()
  const compte = useBankAccount()
  const enregistrer = useSaveBankAccount()
  const document_ = useBankAccountDocument()
  const carte = useRef<HTMLElement>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const corps = useId()

  const [ouvert, setOuvert] = useState(false)
  // `null` : on lit le RIB enregistré ; un objet : on en saisit un nouveau.
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null)
  const [erreurs, setErreurs] = useState<Record<string, string>>({})

  const fermer = useCallback(() => setOuvert(false), [])

  // Arrivé par le lien de l'e-mail (`#rib`) : la carte s'ouvre et se montre.
  // Après le premier rendu : le serveur ne connaît pas le `#`, l'ouvrir plus tôt
  // ferait diverger l'hydratation.
  useEffect(() => {
    if (window.location.hash !== '#rib') return
    const id = requestAnimationFrame(() => {
      setOuvert(true)
      carte.current?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    if (!ouvert) return
    const ailleurs = (e: PointerEvent) => {
      const cible = e.target as Node | null
      if (!cible || carte.current?.contains(cible)) return
      // Un toast ou une fenêtre ouverts depuis la carte vivent dans un portail : on les laisse.
      if (cible instanceof Element && cible.closest('[role="dialog"], [role="status"], [role="alert"]')) return
      fermer()
    }
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer()
    }
    document.addEventListener('pointerdown', ailleurs)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('pointerdown', ailleurs)
      document.removeEventListener('keydown', echap)
    }
  }, [ouvert, fermer])

  const c = compte.data
  const statut: BankAccountStatus = c?.status ?? 'missing'
  const aUnCompte = statut !== 'missing'
  // Sans RIB, ou refusé : le formulaire tout de suite.
  const saisie = brouillon ?? (statut === 'missing' || statut === 'rejected' ? VIDE : null)

  const modifier = (patch: Partial<Brouillon>) => {
    setBrouillon({ ...(saisie ?? VIDE), ...patch })
    setErreurs((e) => {
      const reste = { ...e }
      for (const k of Object.keys(patch)) delete reste[k]
      return reste
    })
  }

  const choisirFichier = (f: File | undefined) => {
    if (!f) return
    const refus = checkFile(f)
    if (refus) {
      setErreurs((e) => ({ ...e, file: refus }))
      return
    }
    modifier({ file: f })
  }

  const valider = () => {
    if (!saisie) return
    const e: Record<string, string> = {}
    if (saisie.holderName.trim().length < 2) e.holderName = 'Le titulaire, tel qu’il figure sur le RIB.'
    if (!ibanValide(saisie.iban)) e.iban = REFUS_CHAMP.INVALID_IBAN
    if (!bicValide(saisie.bic)) e.bic = REFUS_CHAMP.INVALID_BIC
    if (!saisie.file) e.file = 'Ajoutez le RIB de votre banque : il sert à vérifier l’IBAN.'
    setErreurs(e)
    if (Object.keys(e).length > 0 || !saisie.file) return

    enregistrer.mutate(
      {
        holderName: saisie.holderName.trim(),
        iban: saisie.iban,
        bic: saisie.bic,
        file: saisie.file,
      },
      {
        onSuccess: () => {
          setBrouillon(null)
          setErreurs({})
          toast.success('RIB enregistré', 'L’équipe le vérifie avant tout virement.')
        },
        onError: (err) => {
          const champs = fieldErrors(err)
          if (champs.length > 0) {
            setErreurs(
              Object.fromEntries(champs.map((f) => [f.field, REFUS_CHAMP[f.code] ?? f.message])),
            )
          } else {
            toast.error('Le RIB n’a pas été enregistré', apiMessage(err))
          }
        },
      },
    )
  }

  const voirDocument = () =>
    document_.mutate(undefined, {
      onSuccess: ({ url }) => window.open(url, '_blank', 'noopener,noreferrer'),
      onError: (e) => toast.error('Le document ne s’ouvre pas', apiMessage(e)),
    })

  const resume = aUnCompte
    ? `${c?.ibanCountry} •••• ${c?.ibanLast4} · ${c?.holderName}`
    : 'Aucun RIB déposé · utile si Stripe bloque'

  return (
    <section id="rib" ref={carte} className="card-shell scroll-mt-24 rounded-2xl">
      <div
        onClick={(e) => {
          if ((e.target as Element).closest('button')) return
          setOuvert((o) => !o)
        }}
        className="flex cursor-pointer items-center gap-4 p-5 lg:px-6"
      >
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold text-navy">RIB de mon entreprise</h2>
          <p className="mt-0.5 truncate text-[13px] text-ink-soft">
            {compte.isPending ? 'Chargement…' : resume}
          </p>
        </div>
        {!compte.isPending && !compte.isError && (
          <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', TON[statut])}>
            {BANK_STATUS_LABEL[statut]}
          </span>
        )}
        <button
          type="button"
          onClick={() => setOuvert((o) => !o)}
          aria-expanded={ouvert}
          aria-controls={corps}
          aria-label={ouvert ? 'Replier' : 'Ouvrir le RIB'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(31,42,55,0.16)] text-navy hover:bg-cream-soft"
        >
          <ChevronDown
            className={cn('h-4 w-4 transition-transform duration-150', ouvert && 'rotate-180')}
            aria-hidden
          />
        </button>
      </div>

      <div
        id={corps}
        hidden={!ouvert}
        className="border-t border-[rgba(31,42,55,0.08)] px-5 pb-5 pt-4 lg:px-6 lg:pb-6"
      >
        {compte.isLoadingError ? (
          <p className="text-[13px] text-ink-soft">{apiMessage(compte.error)}</p>
        ) : (
          <>
            <p className="text-[13px] leading-relaxed text-ink-mid">
              Le compte où Lab’s Food vous vire votre part quand le paiement ne passe
              pas par Stripe (CESU, avance immédiate, ou Stripe bloqué). Il doit être
              au nom de votre entreprise.
            </p>

            {statut === 'rejected' && c?.rejectionReason && (
              <div className="mt-3 rounded-xl border border-danger/25 bg-danger/5 px-3 py-2 text-[13px] leading-relaxed text-ink">
                <span className="font-semibold text-danger">RIB refusé : </span>
                <span className="whitespace-pre-line">{c.rejectionReason}</span>
              </div>
            )}

            {aUnCompte && !saisie && c && (
              <>
                <dl className="mt-4 space-y-2 border-t border-[rgba(31,42,55,0.08)] pt-4 text-[13px]">
                  <Ligne label="Titulaire" value={c.holderName ?? '—'} />
                  <Ligne label="Compte" value={`${c.ibanCountry} •••• •••• ${c.ibanLast4}`} />
                  <Ligne label="BIC" value={c.bic ?? '—'} />
                  {c.submittedAt && (
                    <Ligne
                      label="Déposé le"
                      value={new Date(c.submittedAt).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}
                    />
                  )}
                </dl>
                {c.document && (
                  <button
                    type="button"
                    onClick={voirDocument}
                    disabled={document_.isPending}
                    className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-[rgba(31,42,55,0.08)] px-3 py-2.5 text-left text-[13px] font-semibold text-navy hover:border-amber/40"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
                      <span className="truncate">{c.document.fileName}</span>
                    </span>
                    <span className="shrink-0 text-xs font-medium text-ink-soft">Voir</span>
                  </button>
                )}
                {statut === 'pending' && (
                  <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                    L’équipe compare le document à l’IBAN saisi et le titulaire à votre
                    raison sociale. Le statut passe à « Vérifié » ensuite.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setBrouillon({ ...VIDE, holderName: c.holderName ?? '' })}
                  className="btn btn-outline mt-4 w-full justify-center text-xs"
                >
                  Changer de RIB
                </button>
              </>
            )}

            {saisie && (
              <div className="mt-2">
                <Champ label="Titulaire du compte" erreur={erreurs.holderName}>
                  <input
                    value={saisie.holderName}
                    onChange={(e) => modifier({ holderName: e.target.value })}
                    placeholder="Raison sociale, telle qu’elle figure sur le RIB"
                    autoComplete="organization"
                    maxLength={140}
                    className="input-base py-2"
                  />
                </Champ>
                <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-[2fr_1fr]">
                  <Champ label="IBAN" erreur={erreurs.iban}>
                    <input
                      value={groupeIban(saisie.iban)}
                      onChange={(e) => modifier({ iban: e.target.value })}
                      placeholder="FR76 3000 6000 0112 3456 7890 189"
                      inputMode="text"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={42}
                      className="input-base py-2 tabular-nums"
                    />
                  </Champ>
                  <Champ label="BIC" erreur={erreurs.bic}>
                    <input
                      value={saisie.bic}
                      onChange={(e) => modifier({ bic: e.target.value.toUpperCase() })}
                      placeholder="AGRIFRPPXXX"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={14}
                      className="input-base py-2"
                    />
                  </Champ>
                </div>

                <input
                  ref={fichier}
                  type="file"
                  accept={ACCEPTED_MIME.join(',')}
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => {
                    choisirFichier(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => fichier.current?.click()}
                  className={cn(
                    'mt-3 flex w-full items-center gap-3 rounded-2xl border-[1.5px] border-dashed bg-cream-soft p-4 text-left',
                    erreurs.file ? 'border-danger/50' : 'border-[rgba(31,42,55,0.16)] hover:border-amber/50',
                  )}
                >
                  {saisie.file ? (
                    <FileText className="h-5 w-5 shrink-0 text-navy" aria-hidden />
                  ) : (
                    <Upload className="h-5 w-5 shrink-0 text-ink-soft" aria-hidden />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-navy">
                      {saisie.file ? saisie.file.name : 'Ajouter le RIB (PDF, JPG ou PNG, 10 Mo max.)'}
                    </span>
                    <span className="block text-[12px] text-ink-soft">
                      {saisie.file
                        ? 'Cliquez pour choisir un autre fichier.'
                        : 'Le document de votre banque, au nom de l’entreprise. Il sert à vérifier l’IBAN.'}
                    </span>
                  </span>
                </button>
                {erreurs.file && <p className="mt-1 text-[12px] text-danger">{erreurs.file}</p>}

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={valider}
                    disabled={enregistrer.isPending}
                    className="btn btn-primary flex-1 justify-center text-xs"
                  >
                    {enregistrer.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    )}
                    Enregistrer mon RIB
                  </button>
                  {brouillon && aUnCompte && (
                    <button
                      type="button"
                      onClick={() => {
                        setBrouillon(null)
                        setErreurs({})
                      }}
                      className="btn btn-outline text-xs"
                    >
                      Annuler
                    </button>
                  )}
                </div>
              </div>
            )}

            <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-ink-soft">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              L’IBAN est chiffré. Seule l’équipe Lab’s Food peut le lire, pour faire un
              virement, et chaque lecture est tracée. Un nouveau RIB est revérifié avant
              tout virement, et vous recevez un e-mail.
            </p>
          </>
        )}
      </div>
    </section>
  )
}

function Champ({
  label,
  erreur,
  children,
}: {
  label: string
  erreur?: string
  children: React.ReactNode
}) {
  return (
    <label className="mt-3 block">
      <span className="mb-1 block text-[11px] text-ink-soft">{label}</span>
      {children}
      {erreur && <span className="mt-1 block text-[12px] text-danger">{erreur}</span>}
    </label>
  )
}

function Ligne({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold text-navy">{value}</dd>
    </div>
  )
}
