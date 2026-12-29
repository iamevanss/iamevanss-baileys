# Rich menus

This package supports WhatsApp's native single-select list as a rich menu, plus quick-reply buttons and carousel cards. These are interactive message formats, not a persistent WhatsApp Business Platform menu; availability and rendering depend on the WhatsApp client and account.

## Native rich menu

Use a list menu when a user should open a menu and select one action from grouped sections:

```js
await sock.sendListMessage(jid, {
  text: 'Welcome to STAIN. Choose what you want to do.',
  footer: 'STAIN Assistant',
  buttonText: 'Open menu',
  sections: [
    {
      title: 'Account',
      rows: [
        { id: 'profile', title: 'My profile', description: 'View account details' },
        { id: 'settings', title: 'Settings', description: 'Manage preferences' }
      ]
    },
    {
      title: 'Help',
      rows: [
        { id: 'commands', title: 'Commands', description: 'Browse available commands' },
        { id: 'support', title: 'Contact support', description: 'Get help with an issue' }
      ]
    }
  ]
})
```

Handle the user's selection from the normal incoming message event. The selected row ID is application-level routing data; validate it and authorise the requested action on the server before performing sensitive operations.

## Quick-reply buttons

```js
await sock.sendButtonsMessage(jid, {
  text: 'Choose an action',
  footer: 'STAIN',
  buttons: [
    { id: 'help', text: 'Help' },
    { id: 'status', text: 'Status' }
  ]
})
```

## Carousel menu

Use a carousel when the menu is visual and has at least two cards:

```js
await sock.sendCarouselMessage(jid, {
  text: 'Choose a section',
  cards: [
    {
      title: 'Documentation',
      body: 'Read the guide',
      image: 'https://example.com/docs.jpg',
      buttons: [{ id: 'docs', text: 'Open docs' }]
    },
    {
      title: 'Support',
      body: 'Get assistance',
      image: 'https://example.com/support.jpg',
      buttons: [{ id: 'support', text: 'Get help' }]
    }
  ]
})
```

## Compatibility and safety notes

- Interactive-message support is client- and account-dependent. Test on current Android, iOS and WhatsApp Web clients before production use.
- Use unique, non-empty IDs and validate incoming selections against the menu the application actually sent.
- Keep menu actions idempotent where possible, and check user permissions for administrative or destructive actions.
- This is not a permanent menu pinned to the chat; send the menu again when appropriate.
- Do not treat successful payload construction or unit tests as proof of live-client rendering.