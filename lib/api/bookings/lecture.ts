import type { BookingStatus, Booking, PageMeta } from './types'

/* Les listes : la pagination et les filtres, communs aux deux points de vue. */

export interface BookingQuery {
  page?: number
  limit?: number
  status?: BookingStatus
  /** Début au plus tôt / au plus tard, ISO. */
  from?: string
  to?: string
  /** `/chef/bookings` seulement. */
  clientId?: string
}

export function unwrap(res: unknown): { data: Booking[]; meta: PageMeta | null } {
  if (Array.isArray(res)) return { data: res as Booking[], meta: null }
  if (res && typeof res === 'object') {
    const o = res as Record<string, unknown>
    for (const k of ['data', 'items', 'bookings']) {
      if (Array.isArray(o[k])) {
        return {
          data: o[k] as Booking[],
          meta: o.meta && typeof o.meta === 'object' ? (o.meta as PageMeta) : null,
        }
      }
    }
  }
  return { data: [], meta: null }
}

export function search(q: BookingQuery): string {
  const p = new URLSearchParams()
  if (q.page != null) p.set('page', String(q.page))
  if (q.limit != null) p.set('limit', String(q.limit))
  if (q.status) p.set('status', q.status)
  if (q.from) p.set('from', q.from)
  if (q.to) p.set('to', q.to)
  if (q.clientId) p.set('clientId', q.clientId)
  const s = p.toString()
  return s ? `?${s}` : ''
}

/** Au-delà, l'écran demanderait une autre lecture que « tout charger ». */
export const PAGES_MAX = 10
