export const minimumOrder = 500
export const freeDeliveryAbove = 1500
export const deliveryFee = 60
export const takaPerDollar = 120
export const maxQuantity = 20
export const dhakaZone = 'Asia/Dhaka'

const hour = 60 * 60 * 1000
const dhakaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: dhakaZone, year: 'numeric', month: '2-digit', day: '2-digit',
})

export function deliveryWindows(now = Date.now()) {
  const parts = Object.fromEntries(dhakaDate.formatToParts(now).map(({ type, value }) => [type, value]))
  const today = Date.parse(`${parts.year}-${parts.month}-${parts.day}T00:00:00+06:00`)
  const windows = []
  for (let day = 0; day < 7; day++) {
    for (let startHour = 9; startHour < 22; startHour++) {
      const start = today + (day * 24 + startHour) * hour
      if (start < now + 2 * hour) continue
      windows.push({ id: new Date(start).toISOString(), end: new Date(start + hour).toISOString() })
    }
  }
  return windows
}

export function totals(subtotal, discountPercent = 0) {
  const discount = Math.floor(subtotal * discountPercent / 100)
  const merchandise = subtotal - discount
  const delivery = merchandise === 0 || merchandise > freeDeliveryAbove ? 0 : deliveryFee
  return { subtotal, discount, merchandise, delivery, total: merchandise + delivery, meetsMinimum: merchandise >= minimumOrder }
}

