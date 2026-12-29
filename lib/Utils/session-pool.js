/**
 * Multi-session lifecycle manager with bounded exponential reconnect backoff.
 * It deliberately does not rotate identities, proxies, or fingerprints.
 */
const LOGGED_OUT = 401

export const createSessionPool = ({
  makeSocket,
  logger,
  maxBackoffMs = 60_000,
  minBackoffMs = 1_000,
  random = Math.random,
  onSessionUpdate,
  onLoggedOut,
  onError
} = {}) => {
  if (typeof makeSocket !== 'function') throw new TypeError('makeSocket must be a function')
  const sessions = new Map()

  const backoff = attempts => {
    const base = Math.min(minBackoffMs * 2 ** Math.max(0, attempts - 1), maxBackoffMs)
    return Math.round(base + random() * base * 0.2)
  }

  const start = async (sessionId, entry) => {
    if (entry.stopped || sessions.get(sessionId) !== entry) return null
    // Repeated add() calls for a connected session must reuse its live socket.
    if (entry.sock) return entry.sock
    if (entry.starting) return entry.starting
    entry.starting = (async () => {
      try {
        const sock = await makeSocket(sessionId)
        if (entry.stopped || sessions.get(sessionId) !== entry) {
          try { sock?.end?.(new Error('Session removed while socket was starting')) } catch {}
          return null
        }
        entry.sock = sock
        onSessionUpdate?.(sessionId, sock)
        const handleUpdate = update => {
          if (sessions.get(sessionId) !== entry || entry.stopped) return
          if (update?.connection === 'open') {
            entry.attempts = 0
            if (entry.timer) clearTimeout(entry.timer)
            entry.timer = null
            return
          }
          if (update?.connection !== 'close') return
          const status = update.lastDisconnect?.error?.output?.statusCode
          if (status === LOGGED_OUT) {
            cleanupEntry(entry)
            sessions.delete(sessionId)
            onLoggedOut?.(sessionId)
            return
          }
          scheduleReconnect(sessionId, entry, update.lastDisconnect?.error)
        }
        entry.handleUpdate = handleUpdate
        sock.ev?.on?.('connection.update', handleUpdate)
        return sock
      } catch (error) {
        onError?.(error, sessionId)
        logger?.error?.({ error, sessionId }, 'Failed to create WhatsApp session')
        scheduleReconnect(sessionId, entry, error)
        return null
      } finally {
        entry.starting = null
      }
    })()
    return entry.starting
  }

  const cleanupEntry = entry => {
    entry.stopped = true
    if (entry.timer) clearTimeout(entry.timer)
    entry.timer = null
    if (entry.handleUpdate) entry.sock?.ev?.off?.('connection.update', entry.handleUpdate)
    entry.handleUpdate = null
    try { entry.sock?.end?.(undefined) } catch {}
  }

  const scheduleReconnect = (sessionId, entry, error) => {
    if (entry.stopped || sessions.get(sessionId) !== entry || entry.timer) return
    if (entry.handleUpdate) entry.sock?.ev?.off?.('connection.update', entry.handleUpdate)
    entry.handleUpdate = null
    const disconnectedSocket = entry.sock
    entry.sock = null
    try { disconnectedSocket?.end?.(error) } catch {}
    entry.attempts += 1
    const delay = backoff(entry.attempts)
    logger?.warn?.({ sessionId, attempt: entry.attempts, delay, error }, 'Session disconnected; scheduling reconnect')
    entry.timer = setTimeout(() => {
      entry.timer = null
      void start(sessionId, entry)
    }, delay)
    entry.timer.unref?.()
  }

  const add = async sessionId => {
    if (typeof sessionId !== 'string' || !sessionId.trim()) throw new TypeError('sessionId must be a non-empty string')
    const id = sessionId.trim()
    let entry = sessions.get(id)
    if (!entry) {
      entry = { attempts: 0, stopped: false, sock: null, timer: null, starting: null, handleUpdate: null }
      sessions.set(id, entry)
    }
    return start(id, entry)
  }

  const remove = sessionId => {
    const entry = sessions.get(sessionId)
    if (!entry) return false
    cleanupEntry(entry)
    sessions.delete(sessionId)
    return true
  }

  const get = sessionId => sessions.get(sessionId)?.sock
  const list = () => [...sessions.keys()]
  const close = () => { for (const id of list()) remove(id) }

  return { add, remove, get, list, close }
}
