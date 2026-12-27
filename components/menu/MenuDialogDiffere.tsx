'use client'

import { useEffect, useState, type ComponentProps } from 'react'
import dynamic from 'next/dynamic'

const charger = () => import('./MenuDialog').then((m) => m.MenuDialog)
const MenuDialog = dynamic(charger, { ssr: false })

/**
 * La carte d'un batch cooker, téléchargée une fois la liste affichée : elle pèse autant
 * que la liste, et rien n'en est visible avant le premier clic. Elle reste montée ensuite,
 * pour que sa fermeture garde son mouvement.
 */
export function MenuDialogDiffere(props: ComponentProps<typeof MenuDialog>) {
  const [demandee, setDemandee] = useState(false)
  if (props.menu && !demandee) setDemandee(true)

  // Prête avant le clic : deux secondes après la liste, sans retarder son affichage.
  useEffect(() => {
    const t = setTimeout(() => void charger().catch(() => {}), 2000)
    return () => clearTimeout(t)
  }, [])

  return demandee ? <MenuDialog {...props} /> : null
}
