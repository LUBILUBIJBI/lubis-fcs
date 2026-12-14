# LUBI's Flashcards v30

A small, offline-capable flashcard app: your questions in, your answers learned.
No account is required, no tracking, and everything works locally on your device.
Optionally connect a free Supabase project to sync your lessons across devices.

This folder contains the **website version** (works on GitHub Pages, on phones and tablets).
The Windows program with the installer lives in the `programm` folder of the project.

---

## What's inside

```text
index.html      the learning app (start page)
editor.html     the .lub editor
manifest.json   app manifest (home screen icon, name, fullscreen)
sw.js           service worker (offline cache)
assets/         CSS, JavaScript, translations, icons
SUPABASE-EINRICHTEN.md   optional cloud-sync setup guide
.nojekyll       tells GitHub Pages to serve the files as they are
```

There is no build step. Upload the files, open `index.html` – done.

## Put it online (GitHub Pages)

1. Create a repository and upload the **contents** of this folder.
2. **Settings → Pages** → Source: **Deploy from a branch** → branch `main`, folder `/ (root)` → **Save**.
3. After a minute the app is available at:

   ```text
   https://<your-name>.github.io/<repository>/
   ```

   The editor lives at `…/editor.html`.

## Install it as an app

- **Android (Chrome / Edge):** open the site → tap **Install** (or menu → *Install app*).
- **iPhone / iPad (Safari or Firefox, iOS/iPadOS 16.4+):**
  Share → **Add to Home Screen** (Firefox: menu ☰ → Share → *Add to Home Screen*).

After that the app starts without a browser bar and keeps working offline.
On iOS 26 you can leave **"Open as Web App"** enabled.

## How it works

1. **Create or import a deck** – type cards directly, or import `.json` / `.lub`.
   Several files at once are fine, and a `.zip` works too: only the `.json` and
   `.lub` files inside are imported, everything else is skipped and listed.
2. **Study** – reveal the answer, then choose *Got it* or *Practise again*.
   Set how often a card must be right in a row before it counts as learned.
   On a phone: swipe up to reveal, right = got it, left = again.
3. **Test** – several decks at once, with three modes: **type in** (automatic
   check), **self-check** (like study: reveal, judge yourself, and set how many
   correct answers in a row a card needs, 1–10; always all selected cards, no
   total question count) and **points**
   (each card collects +1/−1, max points 1–10, cards repeat until they reach it;
   optional eliminate threshold from −1 to −10, then an extra test or `.lub`
   lesson with the eliminated cards).
   Result with a list of mistakes.
   On a phone: tap **Test** in the bottom bar – all decks are preselected, so you can
   start right away.
4. **Export** – as `.lub` (encrypted, optionally password protected) or as open `.json`.
   In the library, **Alle als .lub** downloads all lessons as one `.lub` file.
5. **Account (optional)** – sync lessons across devices. Open **Account** at the top
   right and sign in with **Google**, **Discord**, or **e-mail + password**. Local and
   cloud lessons are merged on sign-in. Without an account, everything stays local and
   offline as before. Own Supabase project? Guide: `SUPABASE-EINRICHTEN.md`.

Tip: on phones and tablets the bottom bar keeps **Library**, **Test** and **AI prompt**
within reach. The moon/sun button at the top switches between light and dark mode and
remembers your choice.

## Interface languages

Deutsch · English · 中文 · Español · Français · Italiano · Türkçe

The language is picked automatically from the device. If the device language is not
supported (e.g. Russian), the app starts in **English**. It can be changed at any time
in the **Language** field at the top right.

## Good to know

- Cards are stored in the **browser storage of the device**, not on a server.
  Clearing the browser data deletes them. If cloud sync is enabled, they are also
  stored in your own Supabase project and come back after signing in.
- Export important decks as **`.lub`** – that file is your backup and can be imported
  on any other device or in the Windows program.
- Website, installed program and home-screen app each have their **own storage**.
  With an account they can share the same cloud lessons.
  To move decks between them, export as `.lub` and import on the other side.
- No internet is needed after the first visit (cloud sync needs internet only while syncing).

## Licence

Personal project. Please ask before publishing modified versions under the same name.
