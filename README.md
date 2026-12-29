# @iamvanss/baileys

A STAIN-enhanced WhatsApp Web API library that delegates protocol and connection handling to the official security-patched Baileys 7.3.1 engine, with pairing validation, rich-message helpers, auth storage, session management and developer utilities.

> **Protocol baseline:** this package uses the official `@whiskeysockets/baileys` **7.3.1** engine for connection, protocol and message delivery. STAIN-specific helpers wrap that engine. Upgrade this pinned dependency only after reviewing upstream security notes and rerunning the suite.

## Install

```sh
npm install @iamvanss/baileys
```

Use a supported Node.js release. The SQLite auth helper requires a Node version with built-in `node:sqlite` (Node 22.5 or newer).

## Quick start

```js
import makeWASocket, { useMultiFileAuthState } from '@iamvanss/baileys'

const { state, saveCreds } = await useMultiFileAuthState('./auth')
const sock = makeWASocket({ auth: state })

sock.ev.on('creds.update', saveCreds)
sock.ev.on('connection.update', ({ connection, qr }) => {
  if (qr) console.log('Scan this QR code using WhatsApp Linked Devices')
  if (connection === 'open') console.log('WhatsApp connected')
})
```

For persistent deployment, keep auth files outside public directories, restrict filesystem permissions, and never commit session credentials.

## Pairing

QR login and phone-number pairing are available. The optional custom pairing code must be exactly eight alphanumeric characters. It is trimmed and normalised to uppercase before being sent. Generated codes use the library's Crockford-style alphabet; custom codes may use other letters and digits, including O, I, L and 0.

```js
const code = await sock.requestPairingCode('234XXXXXXXXXX', 'AB12CDEF')
console.log(code)
```

Omit the second argument to let the library generate a code. Use the phone number in international format without a leading plus sign, and request the code only after the socket is ready for pairing.

## Feature overview

### Connection and identity
- Multi-device socket architecture and connection events
- QR and phone-number pairing
- Multi-file authentication state
- SQLite authentication state with migration support
- LID / phone-number resolution helpers
- Communities, privacy, interop and GraphQL socket layers
- Newsletter and MEX-related utilities present in the source tree
- Terminal connection UI and STAIN branding

### Messages and media
- Standard text, media, location, contact, poll and forwarding flows supported by the underlying socket
- Native reply buttons using the current `replyButtons` message shape
- Native interactive list messages
- Rich-response and raw message helpers
- AI-style content builders for tables, lists, syntax-highlighted code, LaTeX, inline LaTeX images and unified responses
- Media albums and status-mention helper
- Action polls with poll-action lookup
- Sequential multi-recipient broadcast helper with optional delay
- Cache-manager and in-memory store utilities
- Multi-session lifecycle manager with bounded reconnect backoff
- ESM command loader with aliases and reload support
- Conservative outbound rate limiter to reduce accidental spam
- Sticker conversion and EXIF metadata helpers (requires FFmpeg on the host)

Button and interactive-message rendering depends on WhatsApp client, account type and protocol behaviour. Keep button counts within the supported limit; verify every message type against current Android, iOS and Web clients before relying on it in production.

#### Reply buttons

```js
await sock.sendButtonsMessage(jid, {
  text: 'What do you want to do?',
  footer: 'STAIN',
  buttons: [
    { id: 'help', text: 'Help' },
    { id: 'status', text: 'Status' }
  ]
})
```

#### Native list / rich menu

For a complete multi-section rich-menu example, incoming-selection handling notes and compatibility guidance, see [docs/RICH-MENU.md](docs/RICH-MENU.md).

```js
await sock.sendListMessage(jid, {
  text: 'Choose a section',
  buttonText: 'Open menu',
  sections: [{
    title: 'Main',
    rows: [
      { id: 'profile', title: 'Profile', description: 'View your profile' },
      { id: 'settings', title: 'Settings', description: 'Change preferences' }
    ]
  }]
})
```

#### Carousel

```js
await sock.sendCarouselMessage(jid, {
  text: 'Choose a card',
  cards: [
    {
      title: 'Documentation',
      body: 'Read the guide',
      image: 'https://example.com/docs.jpg',
      buttons: [{ id: 'docs', text: 'Open docs' }]
    },
    {
      title: 'Support',
      body: 'Get help',
      image: 'https://example.com/support.jpg',
      buttons: [{ id: 'support', text: 'Get help' }]
    }
  ]
})
```

The button, list and carousel helpers use the official engine's current interactive-message API. The separate `sendRichResponse()` helper builds WhatsApp's specialised rich-response payload; treat it as experimental because rendering depends on WhatsApp's private client-side support.

### Authentication storage
The SQLite helper uses the built-in `node:sqlite` module. SQLite contents are not application-encrypted by this helper, so protect the database with operating-system permissions and encrypted storage where appropriate. Back up session data securely.

```js
import makeWASocket, { useSqliteAuthState } from '@iamvanss/baileys'

const { state, saveCreds } = await useSqliteAuthState('./auth/auth.db')
const sock = makeWASocket({ auth: state })
sock.ev.on('creds.update', saveCreds)
```

### Session pool and command loader

`createSessionPool()` manages multiple named sockets, reconnect backoff, logout removal and explicit cleanup. `createCommandHandler()` loads ESM command modules from a trusted directory; each module exports a `name`, an `execute(context)` function, and optional `aliases`.

```js
import { createSessionPool, createCommandHandler, createRateLimiter } from '@iamvanss/baileys'

const pool = createSessionPool({ makeSocket: async sessionId => createSocketForSession(sessionId) })
const socket = await pool.add('primary')
const commands = await createCommandHandler(socket, { commandsDir: './commands', prefix: '.' })
const limiter = createRateLimiter({ maxPerMinute: 8, maxPerHour: 200 })

// Check before sending; only record after a send succeeds.
const delay = limiter.getDelay('recipient@s.whatsapp.net', 'hello')
if (delay >= 0) {
  if (delay) await new Promise(resolve => setTimeout(resolve, delay))
  await socket.sendMessage('recipient@s.whatsapp.net', { text: 'hello' })
  limiter.record('recipient@s.whatsapp.net', 'hello')
}

// On shutdown:
commands.stop()
pool.close()
```

Use the limiter to prevent accidental bursts and repetitive sends. It is not a guarantee against account restrictions, and this library does not attempt to evade platform enforcement through identity or proxy rotation.

## Development and verification

```sh
npm install --ignore-scripts
npm test
npm run build
npm pack --dry-run --ignore-scripts
```

The repository's CI performs JavaScript syntax checks, smoke tests and a package-content check. These checks are not a live WhatsApp end-to-end test; a successful CI run does not prove every pairing, button or media flow works against current WhatsApp clients.

## Upstream updates and security

Official release notes: https://github.com/WhiskeySockets/Baileys/releases

The upstream v7.3.1 release fixes six security issues affecting versions up to v7.3.0. This fork delegates protocol handling to the pinned upstream package instead of maintaining a separate divergent protocol implementation. Review release notes before changing the dependency, preserve upstream notices, and run the full test suite before publishing. Do not install obfuscated third-party button packages; use the library's own supported interactive-message API.

## Project

- Repository: https://github.com/iamevanss/iamevanss-baileys
- License: MIT, with third-party notices retained in `THIRD_PARTY_NOTICES/`
- Telegram: https://t.me/heisevanss
