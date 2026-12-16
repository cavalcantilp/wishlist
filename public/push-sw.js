// Ajouté au service worker de l'appli : affiche les notifications push et ouvre l'appli au toucher.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Wishlist', {
      body: data.body || '',
      icon: 'icon-192.png',
      badge: 'favicon.png',
      tag: data.tag,
      data: { url: data.url || self.registration.scope },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.registration.scope))
      if (open) {
        open.postMessage({ type: 'wishlist-open', url })
        return open.focus()
      }
      return self.clients.openWindow(url)
    }),
  )
})
