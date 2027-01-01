import { describe, expect, it } from 'vitest'
import type { Booking } from '@/lib/api/bookings'
import { aPayer, aPayerSession, prixSession } from '@/lib/client/a-payer'
import { aPayerResa } from '@/components/client/reservation/PrixRecap'
import { lisible } from './outils'

describe('ce que paie le client', () => {
  it('ne déduit la moitié qu’avec l’avance immédiate', () => {
    const session = { resteCents: 16_500, creditCents: 8_250 }
    expect(aPayer({ ...session, moyen: 'avance_immediate' })).toEqual({
      cents: 8_250,
      avantCents: 16_500,
      creditPlusTardCents: 0,
    })
    for (const moyen of ['cb', 'cesu', null, undefined]) {
      expect(aPayer({ ...session, moyen })).toEqual({
        cents: 16_500,
        avantCents: null,
        creditPlusTardCents: 8_250,
      })
    }
  })

  it('demande le total quand il n’y a pas de crédit, même avec l’avance immédiate', () => {
    expect(aPayer({ resteCents: 9_900, creditCents: 0, moyen: 'avance_immediate' })).toEqual({
      cents: 9_900,
      avantCents: null,
      creditPlusTardCents: 0,
    })
  })

  const session = (over: object) =>
    ({ amountTtc: 16_500, priceCents: 15_000, amountAfterTax: 8_250, request: null, ...over }) as unknown as Booking

  it('retire la carte cadeau, et prend le crédit calculé par l’API', () => {
    const b = session({
      toPayCents: 6_500,
      taxCreditCents: 3_250,
      request: { paymentMethod: 'avance_immediate' },
    })
    expect(aPayerSession(b)).toEqual({ cents: 3_250, avantCents: 6_500, creditPlusTardCents: 0 })
  })

  it('annonce une session comme le client la paiera', () => {
    const prix = prixSession(session({ request: { paymentMethod: 'cb' } }))
    expect(prix.apresCredit).toBeNull()
    expect(lisible(prix.total)).toBe('165,00 €')
    expect(lisible(prix.creditPlusTard)).toBe('82,50 €')
  })

  it('à la réservation : code et carte cadeau comptés, rien à Monaco', () => {
    const prix = {
      amountTtc: 16_500,
      amountAfterTax: 8_250,
      toPayCents: 10_000,
      taxCreditCents: 5_000,
    } as Parameters<typeof aPayerResa>[0]
    expect(aPayerResa(prix, 'avance_immediate').cents).toBe(5_000)
    expect(aPayerResa(prix, 'cb')).toMatchObject({ cents: 10_000, creditPlusTardCents: 5_000 })
    expect(aPayerResa(prix, 'cb', true)).toMatchObject({ cents: 10_000, creditPlusTardCents: 0 })
  })
})
