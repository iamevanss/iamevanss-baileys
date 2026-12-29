import assert from 'node:assert/strict'
import { makeMessageBuilderSocket } from '../lib/Socket/message-builder.js'

const sent = []
const sock = makeMessageBuilderSocket({
  sendMessage: async (jid, content, options) => {
    const item = { jid, content, options }
    sent.push(item)
    return item
  },
  relayMessage: async () => 'message-id',
  waUploadToServer: async () => ({})
})

await sock.sendButtonsMessage('123@s.whatsapp.net', {
  text: 'Choose',
  footer: 'STAIN',
  buttons: [{ id: 'yes', text: 'Yes' }, { id: 'no', text: 'No' }]
})
assert.equal(sent[0].content.replyButtons.body, 'Choose')
assert.equal(sent[0].content.replyButtons.footer, 'STAIN')
assert.deepEqual(sent[0].content.replyButtons.buttons, [{ id: 'yes', text: 'Yes' }, { id: 'no', text: 'No' }])
await assert.rejects(
  sock.sendButtonsMessage('123@s.whatsapp.net', { buttons: [{ id: '', text: 'Invalid' }] }),
  /non-empty string id and text/
)

await sock.sendListMessage('123@s.whatsapp.net', {
  text: 'Pick an option',
  buttonText: 'Open menu',
  sections: [{ title: 'Main', rows: [{ id: 'help', title: 'Help' }] }]
})
assert.equal(sent[1].content.interactive.nativeFlow.buttons[0].type, 'single_select')
assert.equal(sent[1].content.interactive.nativeFlow.buttons[0].title, 'Open menu')

await sock.sendCarouselMessage('123@s.whatsapp.net', {
  text: 'Choose a card',
  cards: [
    { title: 'One', body: 'First', image: 'https://example.com/one.jpg', buttons: [{ id: 'one', text: 'Select one' }] },
    { title: 'Two', body: 'Second', image: 'https://example.com/two.jpg', buttons: [{ id: 'two', text: 'Select two' }] }
  ]
})
assert.equal(sent[2].content.interactive.carousel.cards.length, 2)
assert.equal(sent[2].content.interactive.carousel.cards[0].buttons[0].type, 'quick_reply')
console.log('Native button, list and carousel tests passed')
