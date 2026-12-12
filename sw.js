'use strict';
const prefix = 'daftar-elmahal-shell-';
const version = prefix + '2026-12-12-2';
const base = self.registration.scope;
const shell = ['index.html','style.css','app.js','manifest.json'].map(name => new URL(name, base).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(shell.map(url => new Request(url, {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(prefix) && k !== version).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate' && (req.url.split(/[?#]/)[0] === base || req.url.split(/[?#]/)[0] === shell[0])) {
    event.respondWith(caches.open(version).then(cache => cache.match(shell[0])).then(found => found || fetch(req)));
  } else if (shell.includes(req.url)) {
    event.respondWith(caches.open(version).then(cache => cache.match(req)).then(found => found || fetch(req)));
  }
});
