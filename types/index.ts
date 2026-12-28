// ─── Testimonial ──────────────────────────────────────────────────────────────

export interface Testimonial {
  id: string
  clientName: string
  /** Absente quand le client ne l'a pas donnée : on n'en invente pas. */
  clientCity?: string
  clientAvatar?: string
  /** Absente quand l'avis n'a pas été noté : pas d'étoiles inventées. */
  rating?: number
  text: string
  date: string
  planUsed?: 'essentiel' | 'confort' | 'premium'
  verified: boolean
}
