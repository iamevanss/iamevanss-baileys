import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const getBody = message => {
  const content = message?.message
  return content?.conversation
    ?? content?.extendedTextMessage?.text
    ?? content?.imageMessage?.caption
    ?? content?.videoMessage?.caption
    ?? content?.documentMessage?.caption
    ?? content?.buttonsResponseMessage?.selectedDisplayText
    ?? content?.listResponseMessage?.title
    ?? content?.templateButtonReplyMessage?.selectedDisplayText
    ?? ''
}

/**
 * Load command modules with { name, execute, aliases? } exports and attach a
 * messages.upsert listener. Works with ESM command files in a controlled folder.
 */
export const createCommandHandler = async (sock, options = {}) => {
  if (!sock?.ev?.on) throw new TypeError('A socket with an event emitter is required')
  if (!options.commandsDir) throw new TypeError('commandsDir is required')
  const prefix = options.prefix ?? '!'
  const logger = options.logger
  const commands = new Map()
  const dir = path.resolve(options.commandsDir)

  const load = async () => {
    commands.clear()
    let files
    try { files = await readdir(dir) } catch (error) {
      if (error.code === 'ENOENT') {
        logger?.warn?.({ dir }, 'Commands directory does not exist')
        return commands
      }
      throw error
    }
    for (const file of files.filter(name => name.endsWith('.js')).sort()) {
      const url = pathToFileURL(path.join(dir, file))
      url.searchParams.set('reload', String(Date.now()))
      try {
        const mod = await import(url.href)
        const command = mod.default ?? mod.command ?? mod
        if (typeof command?.name !== 'string' || typeof command.execute !== 'function') {
          logger?.warn?.({ file }, 'Skipping command without name and execute()')
          continue
        }
        commands.set(command.name.toLowerCase(), command)
        for (const alias of command.aliases ?? []) {
          if (typeof alias === 'string' && alias.trim()) commands.set(alias.toLowerCase(), command)
        }
      } catch (error) {
        logger?.error?.({ error, file }, 'Could not load command')
        options.onError?.(error, { file, phase: 'load' })
      }
    }
    return commands
  }

  await load()
  const handler = async ({ messages = [], type } = {}) => {
    if (type !== 'notify') return
    for (const msg of messages) {
      try {
        if (!msg?.message || msg.key?.fromMe) continue
        const body = getBody(msg).trim()
        if (!body.startsWith(prefix)) continue
        const [rawName = '', ...args] = body.slice(prefix.length).trim().split(/\s+/)
        if (!rawName) continue
        const command = commands.get(rawName.toLowerCase())
        if (!command) continue
        const jid = msg.key.remoteJid
        await command.execute({
          sock, msg, args, text: args.join(' '), jid,
          sender: msg.key.participant || jid,
          isGroup: typeof jid === 'string' && jid.endsWith('@g.us')
        })
      } catch (error) {
        if (options.onError) options.onError(error, msg)
        else logger?.error?.({ error }, 'Command execution failed')
      }
    }
  }
  sock.ev.on('messages.upsert', handler)
  return {
    commands,
    reload: load,
    stop: () => sock.ev.off?.('messages.upsert', handler)
  }
}
