import assert from 'node:assert/strict'
import { generatePairingCode, isValidPairingCode, normalizePairingCode } from '../lib/Features/pairing.js'

for (let i = 0; i < 100; i++) {
  const code = generatePairingCode()
  assert.equal(code.length, 8)
  assert.equal(isValidPairingCode(code), true)
}

assert.equal(normalizePairingCode('ab12cdef'), 'AB12CDEF')
assert.equal(normalizePairingCode('stain123'), 'STAIN123')
assert.equal(normalizePairingCode('o0il1234'), 'O0IL1234')
assert.equal(isValidPairingCode('AB12CDEF'), true)
assert.equal(isValidPairingCode('AB12CDE0'), false)
assert.throws(() => normalizePairingCode('ABC'))
assert.throws(() => normalizePairingCode('AB12CDE!'))
assert.throws(() => normalizePairingCode(12345678))
console.log('pairing helper tests passed')
