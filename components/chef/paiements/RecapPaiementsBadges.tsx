'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, CreditCard, Shield, ShieldCheck, Ticket, Zap } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useCesuFee, usePaymentMethods } from '@/lib/api/chef-money'
import {
  useChefDocuments,
  type ChefDocumentType,
  type DocumentStatus,
} from '@/lib/api/chef-documents'
import { EtatCarte } from './MoyensAcceptes'
import {
  AIDE_AVANCE,
  AIDE_CARTE,
  AIDE_MONACO,
  aideCesu,
  sousTitreCesu,
  tauxCesu,
} from './textes'

/**
 * « Ma vitrine » : récapitulatif des moyens de paiement acceptés et des badges
 * (MajorD, 08/12). Aucune action ici : chaque lien mène à la page où l'on règle
 * (Mode de rémunération, Mon dossier).
 */
export default function RecapPaiementsBadges() {
  return (
    <Card title="Paiements et badges">
      <p className="-mt-2 text-[13px] leading-relaxed text-ink-soft">
        Récapitulatif de ce que vos clients voient. Rien ne se règle ici : chaque lien mène à
        la bonne page.
      </p>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Paiements />
        <Badges />
      </div>
    </Card>
  )
}

function Paiements() {
  const moyens = usePaymentMethods()
  const taux = tauxCesu(useCesuFee().data?.feeBps)
  const m = moyens.data
  return (
    <Bloc
      titre="Comment vos clients vous paient"
      intro="Vos clients ne voient que les moyens que vous acceptez. Vous les choisissez dans Mode de rémunération."
      pied={
        <>
          <span className="flex items-center gap-1 text-xs text-ink-soft">
            À Monaco : carte bancaire seule
            <InfoPopover label="Pourquoi la carte seule à Monaco ?">{AIDE_MONACO}</InfoPopover>
          </span>
          <Lien href="/espace-chef/remuneration">Mode de rémunération</Lien>
        </>
      }
    >
      {moyens.isPending ? (
        <Squelette />
      ) : !m ? (
        <p className="mt-3 text-[13px] text-ink-soft">
          Impossible d’afficher vos moyens de paiement pour l’instant.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          <Ligne
            Icone={CreditCard}
            nom="Carte bancaire"
            aide={AIDE_CARTE}
            detail="Toujours acceptée, dès que votre compte de versement est activé"
            etat={<EtatCarte pret={m.cardReady} />}
          />
          <Ligne
            Icone={Zap}
            nom="Avance immédiate"
            aide={AIDE_AVANCE}
            detail="Votre client ne paie que la moitié du prix"
            etat={<Accepte oui={m.immediateAdvanceEnabled} feminin />}
          />
          <Ligne
            Icone={Ticket}
            nom="CESU préfinancé"
            aide={aideCesu(taux)}
            detail={sousTitreCesu(taux)}
            etat={<Accepte oui={m.cesuEnabled} />}
          />
        </ul>
      )}
    </Bloc>
  )
}

/** Les badges posés par Lab’s Food à partir des pièces validées (API `vitrine.service`). */
const BADGES: { type: ChefDocumentType; nom: string; piece: string }[] = [
  { type: 'haccp', nom: 'HACCP', piece: 'Formation hygiène alimentaire' },
  { type: 'rc-pro', nom: 'Assuré', piece: 'Assurance responsabilité civile professionnelle' },
  { type: 'ddpp', nom: 'Déclaré DDPP', piece: 'Récépissé de déclaration DDPP' },
]

const AIDE_BADGE =
  'Un badge rassure vos clients parce que c’est Lab’s Food qui l’a vérifié : il apparaît quand la pièce est validée et disparaît si elle expire.'

function Badges() {
  const dossier = useChefDocuments()
  const statut = (type: ChefDocumentType): DocumentStatus =>
    dossier.data?.documents.find((d) => d.type === type)?.status ?? 'missing'
  return (
    <Bloc
      titre="Vos badges"
      intro="Lab’s Food les ajoute à votre vitrine quand la pièce correspondante est validée."
      pied={
        <>
          <span />
          <Lien href="/espace-chef/dossier">Mon dossier</Lien>
        </>
      }
    >
      {dossier.isPending ? (
        <Squelette />
      ) : (
        <ul className="mt-3 space-y-2">
          {BADGES.map((b) => {
            const s = statut(b.type)
            const obtenu = s === 'valid' || s === 'expiring'
            return (
              <Ligne
                key={b.type}
                Icone={obtenu ? ShieldCheck : Shield}
                attenue={!obtenu}
                nom={b.nom}
                aide={AIDE_BADGE}
                detail={b.piece}
                etat={<EtatBadge statut={s} />}
              />
            )
          })}
        </ul>
      )}
    </Bloc>
  )
}

function EtatBadge({ statut }: { statut: DocumentStatus }) {
  if (statut === 'valid' || statut === 'expiring') return <Pastille ok>Sur votre vitrine</Pastille>
  if (statut === 'submitted' || statut === 'reviewing')
    return <Pastille>En vérification</Pastille>
  if (statut === 'expired') return <Pastille>Expirée, à remplacer</Pastille>
  if (statut === 'rejected') return <Pastille>Refusée, à redéposer</Pastille>
  return <Pastille>Pièce à déposer</Pastille>
}

function Accepte({ oui, feminin = false }: { oui: boolean; feminin?: boolean }) {
  const e = feminin ? 'e' : ''
  return oui ? <Pastille ok>Accepté{e}</Pastille> : <Pastille>Non accepté{e}</Pastille>
}

function Pastille({ ok = false, children }: { ok?: boolean; children: ReactNode }) {
  return ok ? (
    <span className="shrink-0 rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-mint-ink">
      {children}
    </span>
  ) : (
    <span className="shrink-0 rounded-full border border-dashed border-[rgba(31,42,55,0.16)] px-2.5 py-1 text-xs font-semibold text-ink-soft">
      {children}
    </span>
  )
}

function Bloc({
  titre,
  intro,
  pied,
  children,
}: {
  titre: string
  intro: string
  pied: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-[rgba(31,42,55,0.08)] bg-cream p-4">
      <p className="text-sm font-semibold text-navy">{titre}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">{intro}</p>
      {children}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">{pied}</div>
    </div>
  )
}

function Ligne({
  Icone,
  nom,
  aide,
  detail,
  etat,
  attenue = false,
}: {
  Icone: typeof CreditCard
  nom: string
  aide: string
  detail: string
  etat: ReactNode
  attenue?: boolean
}) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-[rgba(31,42,55,0.08)] bg-paper px-3 py-2.5">
      <Icone
        className={`h-[18px] w-[18px] shrink-0 ${attenue ? 'text-ink-soft' : 'text-navy'}`}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[13px] font-semibold text-navy">
          {nom}
          <InfoPopover label={`${nom} : qu’est-ce que c’est ?`}>{aide}</InfoPopover>
        </p>
        <p className="text-xs leading-relaxed text-ink-soft">{detail}</p>
      </div>
      {etat}
    </li>
  )
}

function Lien({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="btn btn-outline px-3.5 py-2 text-xs">
      {children}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  )
}

function Squelette() {
  return <div className="mt-3 h-36 animate-pulse rounded-xl bg-cream-soft" />
}
