export const isOnMobile = () => window.matchMedia('(pointer: coarse)').matches

export function visitorTriesAnyway() {
  const warning = document.getElementById('mobile-warning')!
  warning.hidden = false
  return new Promise<void>((resolve) => {
    document.getElementById('try-anyway')!.addEventListener('click', () => {
      warning.hidden = true
      resolve()
    }, { once: true })
  })
}
