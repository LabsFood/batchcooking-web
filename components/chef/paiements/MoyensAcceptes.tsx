'use client'

import type { ReactNode } from 'react'
import { Card } from '@/components/chef/ChefPage'
import { Interrupteur } from '@/components/chef/tarifs/champs'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import {
  useCesuFee,
  usePaymentMethods,
  useSavePaymentMethods,
  type ChefPaymentMethods,
} from '@/lib/api/chef-money'
import { AIDE_AVANCE, AIDE_CARTE, aideCesu, sousTitreCesu, tauxCesu } from './textes'

/**
 * « Mode de rémunération » : les moyens de paiement que le batch cooker accepte
 * (MajorD, 08/12). La carte est toujours acceptée ; l'avance immédiate et le CESU
 * se règlent ici, enregistrés dès qu'on touche l'interrupteur. Un client ne voit
 * que les moyens acceptés.
 */
export default function MoyensAcceptes() {
  const toast = useToast()
  const moyens = usePaymentMethods()
  const save = useSavePaymentMethods()
  const taux = tauxCesu(useCesuFee().data?.feeBps)
  const m = moyens.data

  function basculer(champ: 'cesuEnabled' | 'immediateAdvanceEnabled', on: boolean) {
    const nom =
      champ === 'cesuEnabled'
        ? { oui: 'Le CESU préfinancé est proposé', non: 'Le CESU préfinancé n’est plus proposé' }
        : { oui: 'L’avance immédiate est proposée', non: 'L’avance immédiate n’est plus proposée' }
    save.mutate(
      { [champ]: on },
      {
        onSuccess: () =>
          toast.success(
            `${on ? nom.oui : nom.non} à vos clients`,
            on ? undefined : 'Y compris pour les prestations réservées pas encore payées.',
          ),
        onError: (e) => toast.error('Le réglage n’a pas été enregistré', apiMessage(e)),
      },
    )
  }

  return (
    <Card title="Moyens de paiement acceptés">
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Vos clients ne voient que ceux que vous acceptez. Enregistré dès que vous touchez un
        interrupteur.
      </p>
      {moyens.isPending ? (
        <div className="mt-4 h-40 animate-pulse rounded-2xl bg-cream-soft" />
      ) : moyens.isLoadingError || !m ? (
        <p className="mt-4 text-[13px] text-ink-soft">{apiMessage(moyens.error)}</p>
      ) : (
        <div className="mt-2">
          <Ligne
            nom="Carte bancaire"
            aide={AIDE_CARTE}
            detail="Toujours acceptée, dès que votre compte de versement est activé."
          >
            <EtatCarte pret={m.cardReady} />
          </Ligne>
          <Ligne
            nom="Avance immédiate"
            aide={AIDE_AVANCE}
            detail="Votre client ne paie que la moitié du prix, l’URSSAF avance le reste."
          >
            <Interrupteur
              on={m.immediateAdvanceEnabled}
              onChange={(on) => basculer('immediateAdvanceEnabled', on)}
              label="Accepter l’avance immédiate"
              disabled={save.isPending}
            />
          </Ligne>
          <Ligne
            nom="CESU préfinancé"
            aide={aideCesu(taux)}
            detail={`${sousTitreCesu(taux)}. Votre client ne paie jamais plus cher.`}
          >
            <Interrupteur
              on={m.cesuEnabled}
              onChange={(on) => basculer('cesuEnabled', on)}
              label="Accepter le CESU préfinancé"
              disabled={save.isPending}
            />
          </Ligne>
        </div>
      )}
    </Card>
  )
}

export function EtatCarte({ pret }: { pret: ChefPaymentMethods['cardReady'] }) {
  return pret ? (
    <span className="shrink-0 rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-mint-ink">
      Activée
    </span>
  ) : (
    <span className="shrink-0 rounded-full border border-dashed border-[rgba(31,42,55,0.16)] px-2.5 py-1 text-xs font-semibold text-ink-soft">
      À activer
    </span>
  )
}

function Ligne({
  nom,
  aide,
  detail,
  children,
}: {
  nom: string
  aide: string
  detail: string
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3 border-t border-[rgba(31,42,55,0.08)] py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-sm font-semibold text-navy">
          {nom}
          <InfoPopover label={`${nom} : comment ça marche ?`}>{aide}</InfoPopover>
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{detail}</p>
      </div>
      {children}
    </div>
  )
}
