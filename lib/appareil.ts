/** L'appareil du visiteur. Un iPad se présente comme un Mac, l'écran tactile le trahit. */
export function appareil(
  nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator,
): 'iphone' | 'android' | 'ordinateur' {
  const ua = nav.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) return 'iphone'
  return /Android/.test(ua) ? 'android' : 'ordinateur'
}
