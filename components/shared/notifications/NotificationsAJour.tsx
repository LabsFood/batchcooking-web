'use client'

import { notificationsAcceptees, useNotificationsTelephone } from '@/lib/notifications/telephone'

/** Dans les deux espaces : après un changement de clés, l'appareil se réabonne tout seul. */
export default function NotificationsAJour() {
  useNotificationsTelephone(notificationsAcceptees())
  return null
}
