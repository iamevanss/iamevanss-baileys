import upstreamMakeWASocket from '@whiskeysockets/baileys'
import { makeMessageBuilderSocket } from './message-builder.js'
import { printTerminalStartup, attachTerminalConnectionUI } from '../Utils/terminal.js'
import { normalizePairingCode } from '../Features/pairing.js'
import { resolveRealJid, resolveParticipantDisplayNumber } from '../Utils/jid-resolver.js'

/**
 * Use the official, security-patched Baileys protocol engine and add STAIN
 * convenience helpers on top. Upstream owns the connection/protocol lifecycle.
 */
const makeWASocket = (config = {}) => {
  printTerminalStartup(config)
  const upstreamSocket = upstreamMakeWASocket(config)
  const socket = makeMessageBuilderSocket(upstreamSocket)

  // Validate custom codes before delegating to upstream's pairing implementation.
  const requestPairingCode = upstreamSocket.requestPairingCode?.bind(upstreamSocket)
  if (requestPairingCode) {
    socket.requestPairingCode = (phoneNumber, customPairingCode) =>
      requestPairingCode(phoneNumber, customPairingCode == null ? undefined : normalizePairingCode(customPairingCode))
  }

  socket.resolveRealJid = (raw, metadata = {}) => resolveRealJid(socket, raw, metadata)
  socket.resolveParticipantDisplayNumber = (raw, metadata = {}) => resolveParticipantDisplayNumber(socket, raw, metadata)
  attachTerminalConnectionUI(socket, config)
  return socket
}
export default makeWASocket
