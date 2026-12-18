export function animateBasketAdd(source, thumbnail) {
  if (!source || matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const from = source.getBoundingClientRect()
  const visibleBasket = document.querySelector('.mobile-basket svg') ?? document.querySelector('.header-basket svg')
  const target = visibleBasket?.getBoundingClientRect()
  if (!target?.width || typeof source.animate !== 'function') return

  const startX = from.left + from.width / 2
  const startY = from.top + from.height / 2
  const deltaX = target.left + target.width / 2 - startX
  const deltaY = target.top + target.height / 2 - startY
  const bubble = document.createElement('span')
  bubble.className = 'cart-flight'
  bubble.setAttribute('aria-hidden', 'true')
  bubble.style.left = startX + 'px'
  bubble.style.top = startY + 'px'
  if (thumbnail) {
    const image = document.createElement('img')
    image.src = thumbnail
    image.alt = ''
    bubble.append(image)
  }
  document.body.append(bubble)
  const flight = bubble.animate([
    { transform: 'translate(-50%, -50%) scale(.65)', opacity: .9 },
    {
      transform: `translate(calc(-50% + ${deltaX * .32}px), calc(-50% + ${deltaY * .36 - 45}px)) scale(1)`,
      offset: .42,
      opacity: 1,
    },
    {
      transform: `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px)) scale(.25)`,
      opacity: .1,
    },
  ], { duration: 575, easing: 'cubic-bezier(.23,.72,.36,1)' })
  const cleanUp = () => bubble.remove()
  flight.finished.then(cleanUp, cleanUp)
}
