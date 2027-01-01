import { describe, expect, it } from 'vitest'
import { appareil } from '@/lib/appareil'
import { lienAndroid, lienGoogle, lienOutlook } from '@/lib/client/agenda'

const session = {
  reference: 'LF-2027-0016',
  startsAt: '2027-01-16T08:00:00.000Z',
  endsAt: '2027-01-16T12:00:00.000Z',
  addressLine: '12 rue de France; 06000 Nice',
  city: 'Nice',
  chef: { displayName: 'Camille & Léo' },
} as Parameters<typeof lienGoogle>[0]

describe('« Ajouter à mon agenda »', () => {
  it('reconnaît l’appareil, iPad compris', () => {
    const sur = (userAgent: string, maxTouchPoints = 0) => appareil({ userAgent, maxTouchPoints })
    expect(sur('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5)).toBe('iphone')
    expect(sur('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('iphone')
    expect(sur('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('ordinateur')
    expect(sur('Mozilla/5.0 (Linux; Android 16; Pixel 9)', 5)).toBe('android')
    expect(sur('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10)).toBe('ordinateur')
  })

  it('remplit Google Agenda et Outlook', () => {
    const g = new URL(lienGoogle(session)).searchParams
    expect(g.get('text')).toBe('Batch cooking · Camille & Léo')
    expect(g.get('dates')).toBe('20270116T080000Z/20270116T120000Z')
    expect(g.get('location')).toBe('12 rue de France; 06000 Nice')
    const o = new URL(lienOutlook(session)).searchParams
    expect(o.get('startdt')).toBe('2027-01-16T08:00:00.000Z')
    expect(o.get('subject')).toBe('Batch cooking · Camille & Léo')
  })

  it('vise l’application d’Android, avec Google Agenda au navigateur en secours', () => {
    const [adresse, intent] = lienAndroid(session).split('#Intent;')
    expect(adresse).toMatch(/^intent:\/\/www\.google\.com\/calendar\/event\?action=TEMPLATE&/)
    const extras = intent.split(';')
    expect(extras).toHaveLength(4)
    expect(extras[1]).toBe('package=com.google.android.calendar')
    expect(decodeURIComponent(extras[2].split('=')[1])).toBe(lienGoogle(session))
  })
})
