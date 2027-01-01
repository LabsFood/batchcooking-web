'use client'

import { useState } from 'react'
import { ApiError } from '@/lib/api/client'
import {
  bloqueJusqua,
  useAddGiftCard,
  useCheckoutPrice,
  useCheckPromoCode,
  useCodesEnLigne,
  useMyCodes,
  type CheckoutQuery,
} from '@/lib/api/codes'
import { apiMessage } from '@/lib/api/messages'
import { codePropre, estCarteCadeau, titreDuChamp } from '@/lib/codes'
import { reasonText } from '@/lib/reason-codes'

const INCOMPLET =
  'Il manque des caractères : une carte cadeau a la forme LF-XXXX-XXXX-XXXX.'

const texteRefusCode = (e: unknown, saisie: string) => {
  const body = e instanceof ApiError ? (e.body as { code?: string } | null) : null
  if (body?.code === 'CODE_FORMAT' && estCarteCadeau(saisie)) return INCOMPLET
  return reasonText(body) ?? apiMessage(e, 'Le code n’a pas pu être vérifié. Réessayez.')
}

/**
 * Le code et la carte cadeau d'une réservation. Un code promo n'est gardé qu'une fois
 * accepté par l'API ; une carte cadeau s'ajoute au compte, et son solde paie d'abord.
 */
export function useCodesResa(base: CheckoutQuery | null) {
  const [promoCode, setPromoCode] = useState<string | null>(null)
  const [skipReduction, setSkipReduction] = useState(false)
  const [avecCarte, setAvecCarte] = useState(true)
  const [erreur, setErreur] = useState<string | null>(null)

  const enLigne = useCodesEnLigne().data
  const codes = useMyCodes()
  const ajouter = useAddGiftCard()
  const verifier = useCheckPromoCode()

  const choix = {
    ...(promoCode ? { promoCode } : {}),
    ...(skipReduction ? { skipReduction: true } : {}),
    ...(avecCarte ? { useGiftCard: true } : {}),
  }
  const tarif = useCheckoutPrice(base && { ...base, ...choix })

  // Une autre formule, une autre ville : le code accepté plus tôt peut ne plus convenir.
  if (promoCode && tarif.error) {
    setErreur(texteRefusCode(tarif.error, promoCode))
    setPromoCode(null)
  }

  const appliquer = (saisie: string, onOk: () => void) => {
    const code = codePropre(saisie)
    if (!base || !code) return
    setErreur(null)
    const onError = (e: unknown) => {
      setErreur(texteRefusCode(e, code))
      if (bloqueJusqua(e)) codes.refetch()
    }
    if (estCarteCadeau(code)) {
      ajouter.mutate(code, {
        onSuccess: () => {
          setAvecCarte(true)
          onOk()
        },
        onError,
      })
    } else {
      verifier.mutate(
        { ...base, ...choix, promoCode: code },
        {
          onSuccess: () => {
            setPromoCode(code)
            onOk()
          },
          onError,
        },
      )
    }
  }

  return {
    /** `null` tant que l'API n'a pas répondu. */
    prix: tarif.data ?? null,
    /** La route n'a pas répondu : la page retombe sur le prix de la formule seule. */
    indisponible: tarif.isError && !promoCode,
    /** Le champ de saisie, selon ce que la console a allumé ; `null` : pas de champ. */
    champ: titreDuChamp(enLigne),
    /** Ce qui part avec la réservation. */
    choix,
    saisie: {
      appliquer,
      enCours: ajouter.isPending || verifier.isPending,
      erreur,
      effacerErreur: () => setErreur(null),
      bloque: !!codes.data?.blockedUntil && new Date(codes.data.blockedUntil) > new Date(),
    },
    retirerReduction: () => {
      if (promoCode) setPromoCode(null)
      else setSkipReduction(true)
    },
    retirerCarte: () => setAvecCarte(false),
    /** Ce que le client a mis de côté, et peut remettre. */
    aRemettre: {
      reduction:
        skipReduction && !promoCode && codes.data?.waitingReduction
          ? () => setSkipReduction(false)
          : null,
      carteCents: !avecCarte ? (codes.data?.giftCards.balanceCents ?? 0) : 0,
      remettreCarte: () => setAvecCarte(true),
    },
  }
}

export type CodesResa = ReturnType<typeof useCodesResa>
