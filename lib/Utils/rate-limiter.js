/**
 * Conservative application-level outbound rate limiting.
 * This is for preventing accidental spam, not for bypassing WhatsApp enforcement.
 */
export const createRateLimiter = ({
  maxPerMinute = 8,
  maxPerHour = 200,
  maxPerDay = 1500,
  minDelayMs = 1500,
  maxDelayMs = 5000,
  maxIdenticalMessages = 3,
  identicalWindowMs = 60 * 60 * 1000,
  now = Date.now,
  random = Math.random
} = {}) => {
  for (const [key, value] of Object.entries({ maxPerMinute, maxPerHour, maxPerDay, maxIdenticalMessages })) {
    if (!Number.isInteger(value) || value < 1) throw new RangeError(`${key} must be a positive integer`)
  }
  if (minDelayMs < 0 || maxDelayMs < minDelayMs || identicalWindowMs < 1) {
    throw new RangeError('Invalid rate-limiter timing configuration')
  }
  let events = []
  let lastSendAt = 0
  const identical = new Map()
  const hash = value => String(value)

  const cleanup = time => {
    events = events.filter(event => time - event.at < 24 * 60 * 60 * 1000)
    for (const [key, record] of identical) {
      if (time - record.lastAt > identicalWindowMs) identical.delete(key)
    }
  }
  const getDelay = (recipient, content = '') => {
    const time = now()
    cleanup(time)
    if (events.filter(e => time - e.at < 24 * 60 * 60 * 1000).length >= maxPerDay) return -1
    const hour = events.filter(e => time - e.at < 60 * 60 * 1000)
    if (hour.length >= maxPerHour) return Math.max(1000, hour[0].at + 60 * 60 * 1000 - time)
    const minute = events.filter(e => time - e.at < 60 * 1000)
    if (minute.length >= maxPerMinute) return Math.max(250, minute[0].at + 60 * 1000 - time)
    const key = hash(`${recipient}:${content}`)
    const duplicate = identical.get(key)
    if (duplicate && time - duplicate.firstAt < identicalWindowMs && duplicate.count >= maxIdenticalMessages) return -1
    const base = minDelayMs + random() * (maxDelayMs - minDelayMs)
    const lastGap = Math.max(0, minDelayMs - (time - lastSendAt))
    return Math.ceil(Math.max(base, lastGap))
  }
  const record = (recipient, content = '') => {
    const time = now()
    cleanup(time)
    events.push({ at: time, recipient, contentHash: hash(content) })
    const key = hash(`${recipient}:${content}`)
    const old = identical.get(key)
    identical.set(key, old && time - old.firstAt < identicalWindowMs
      ? { firstAt: old.firstAt, lastAt: time, count: old.count + 1 }
      : { firstAt: time, lastAt: time, count: 1 })
    lastSendAt = time
  }
  const getStats = () => {
    const time = now()
    cleanup(time)
    return {
      lastMinute: events.filter(e => time - e.at < 60 * 1000).length,
      lastHour: events.filter(e => time - e.at < 60 * 60 * 1000).length,
      lastDay: events.length,
      limits: { perMinute: maxPerMinute, perHour: maxPerHour, perDay: maxPerDay }
    }
  }
  const reset = () => { events = []; identical.clear(); lastSendAt = 0 }
  return { getDelay, record, getStats, reset }
}
