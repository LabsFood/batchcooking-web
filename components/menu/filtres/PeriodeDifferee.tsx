'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/shared/Skeleton'

/** Le calendrier n'apparaît que dans un panneau ouvert : il n'est téléchargé qu'à ce moment. */
export const PeriodeCalendrier = dynamic(
  () => import('./PeriodeCalendrier').then((m) => m.PeriodeCalendrier),
  { ssr: false, loading: () => <Skeleton className="h-80 w-full rounded-2xl" /> },
)
