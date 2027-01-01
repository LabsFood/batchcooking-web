import 'server-only'
import { publicGet } from '@/lib/api/server'
import type { CodesEnLigne } from '@/lib/codes'

/**
 * Ce que l'équipe a allumé dans la console, pour les pages rendues par le serveur (relu
 * toutes les cinq minutes). Sans réponse de l'API : `null`, et rien n'est proposé.
 */
export const lireCodesEnLigne = async () =>
  (await publicGet<CodesEnLigne>('/codes/online')) ?? null
