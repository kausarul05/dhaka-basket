let activeFlight

export function cancelBasketFlight() {
  activeFlight?.cancel()
}

export function flyProductToBasket(button) {
  if (!button || matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const image = button.closest('[data-basket-product]')?.querySelector('[data-product-image] img')
  const basket = document.querySelector('[data-basket-target]')
  if (!image?.naturalWidth || !basket || typeof image.animate !== 'function') return

  const imageRect = image.getBoundingClientRect()
  const to = basket.getBoundingClientRect()
  if (!imageRect.width || !to.width) return
  const visibleCenter = imageRect.top + imageRect.height / 2
  const from = visibleCenter > to.bottom && visibleCenter < innerHeight ? imageRect : button.getBoundingClientRect()

  cancelBasketFlight()
  const ghost = document.createElement('img')
  ghost.src = image.currentSrc
  ghost.alt = ''
  ghost.setAttribute('aria-hidden', 'true')
  ghost.className = 'basket-flight'
  ghost.style.left = from.left + from.width / 2 + 'px'
  ghost.style.top = from.top + from.height / 2 + 'px'
  document.body.append(ghost)

  const x = to.left + to.width / 2 - (from.left + from.width / 2)
  const y = to.top + to.height / 2 - (from.top + from.height / 2)
  const lift = Math.min(100, Math.max(40, Math.hypot(x, y) * .14))
  const position = (dx, dy, scale) => `translate3d(${dx}px,${dy}px,0) translate(-50%,-50%) scale(${scale})`
  const animation = ghost.animate([
    { transform: position(0, 0, 1), opacity: 1, easing: 'ease-out' },
    { transform: position(x * .28, y * .24 - lift, .9), opacity: 1, offset: .37, easing: 'cubic-bezier(.36,.12,.38,1)' },
    { transform: position(x, y, .16), opacity: 0 },
  ], { duration: 535 })
  activeFlight = animation

  function cleanup() {
    ghost.remove()
    if (activeFlight === animation) activeFlight = undefined
  }

  animation.finished.then(() => {
    cleanup()
    if (basket.isConnected) basket.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }],
      { duration: 210, easing: 'ease-out' },
    )
  }, cleanup)
}
