import assert from 'node:assert/strict'
import { createRateLimiter } from '../lib/Utils/rate-limiter.js'
import { createSessionPool } from '../lib/Utils/session-pool.js'

let time = 1_000_000
const limiter = createRateLimiter({
  maxPerMinute: 10, maxPerHour: 20, maxPerDay: 40,
  minDelayMs: 0, maxDelayMs: 0, now: () => time, random: () => 0
})
assert.equal(limiter.getDelay('123@s.whatsapp.net', 'hello'), 0)
limiter.record('123@s.whatsapp.net', 'hello')
limiter.record('123@s.whatsapp.net', 'hello')
limiter.record('123@s.whatsapp.net', 'hello')
assert.equal(limiter.getDelay('123@s.whatsapp.net', 'hello'), -1)
assert.equal(limiter.getStats().lastMinute, 3)
time += 61_000
assert.equal(limiter.getStats().lastMinute, 0)
limiter.reset()
assert.equal(limiter.getStats().lastDay, 0)

const listeners = new Map()
const pool = createSessionPool({
  makeSocket: async id => ({
    id,
    ev: {
      on: (name, fn) => listeners.set(id, fn),
      off: (name, fn) => { if (listeners.get(id) === fn) listeners.delete(id) }
    },
    end: () => {}
  }),
  random: () => 0
})
const sock = await pool.add('alpha')
assert.equal(sock.id, 'alpha')
assert.equal(await pool.add('alpha'), sock, 'adding an active session must reuse its existing socket')
assert.equal(pool.get('alpha'), sock)
assert.deepEqual(pool.list(), ['alpha'])
assert.equal(pool.remove('alpha'), true)
assert.equal(pool.get('alpha'), undefined)
assert.equal(pool.remove('alpha'), false)
pool.close()

let reconnectCount = 0
let reconnectHandler
const reconnectPool = createSessionPool({
  makeSocket: async () => {
    reconnectCount += 1
    return {
      ev: {
        on: (name, fn) => { reconnectHandler = fn },
        off: (name, fn) => { if (reconnectHandler === fn) reconnectHandler = null }
      },
      end: () => {}
    }
  },
  minBackoffMs: 1,
  maxBackoffMs: 1,
  random: () => 0
})
await reconnectPool.add('retry')
reconnectHandler({ connection: 'close', lastDisconnect: { error: { output: { statusCode: 408 } } } })
await new Promise(resolve => setTimeout(resolve, 20))
assert.equal(reconnectCount, 2)
reconnectPool.close()
console.log('Session-pool and rate-limiter tests passed')
