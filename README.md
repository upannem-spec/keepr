# Keepr — notes that sync everywhere

A notes app built with **plain HTML, CSS and JavaScript** — no framework, no build step,
no bundler — with **Firebase Authentication** and **Cloud Firestore** as the backend.
It deploys to Vercel as a static site in about a minute.

![stack](https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-vanilla-fbbc04)
![backend](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-1a73e8)

---

## Features

**Notes**
- Create, edit, and delete notes in a masonry grid, like Google Keep
- 12 note colours, picked from a swatch row on the card or in the editor
- Pin notes to the top of the list
- Archive notes, then unarchive them later
- Trash with **Undo** toast, restore, and "Empty trash" (batch delete)
- Labels: add several per note, filter the whole list by a label
- Live search across titles, bodies, and labels
- Full note editor modal: title, body, labels, colour, archive, delete

**Accounts and data**
- Email + password sign-up / sign-in
- Google sign-in (one popup)
- Password reset email
- Per-user data isolation enforced by Firestore security rules
- Realtime sync: open two tabs and watch notes appear on both
- Offline support via IndexedDB persistence — notes still load and queue writes without a network

**Extras**
- Light and dark themes, remembered in `localStorage`, dark by default when your OS prefers it
- Sample notes: one click fills an empty account with 7 example notes (different colours and labels)
- Export every note to a JSON file
- Responsive: sidebar drawer on mobile, bottom-sheet editor
- Keyboard shortcuts: `/` focuses search, `n` starts a new note, `Esc` closes the editor
- Accessible: focus rings, ARIA labels, cards open with `Enter`/`Space`

---

## Project structure

```
keepr/
├── index.html                 # All markup: auth screen, app shell, editor modal
├── css/
│   └── styles.css             # Design tokens, light/dark themes, layout
├── js/
│   ├── firebase-config.js     # Your Firebase config + SDK init  ← edit this
│   └── app.js                 # Auth, Firestore sync, rendering, all interactions
├── firestore.rules            # Security rules (owner-only access)
├── vercel.json                # Static hosting config for Vercel
└── README.md
```

Data model — one document per note, scoped to the signed-in user:

```
users/{uid}/notes/{noteId}
  title      string
  body       string
  labels     array<string>
  color      string     "default" | "red" | "orange" | ... | "gray"
  pinned     boolean
  archived   boolean
  trashed    boolean
  createdAt  timestamp
  updatedAt  timestamp
```

---

## 1. Set up Firebase (5 minutes)

1. Go to the [Firebase console](https://console.firebase.google.com) and click **Add project**.
   Give it a name (e.g. `keepr`), and you can turn Google Analytics off.
2. In the project, click the **web icon `</>`** on the overview page, register an app
   (nickname `keepr-web`, no hosting needed), and copy the `firebaseConfig` object it shows you.
3. Open `js/firebase-config.js` and replace the `PASTE_*` values with yours:

   ```js
   export const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "keepr-1234.firebaseapp.com",
     projectId: "keepr-1234",
     storageBucket: "keepr-1234.appspot.com",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcdef123456",
   };
   ```

   Until you do this, the page shows an "Almost there" screen instead of the app.

4. **Enable sign-in methods:** Authentication → *Get started* → **Sign-in method**
   - Enable **Email/Password**
   - Enable **Google**, pick a support email, save
5. **Create the database:** Firestore Database → *Create database* → choose a location →
   start in **production mode**.
6. **Add the security rules:** Firestore Database → **Rules** tab → replace everything with
   the contents of [`firestore.rules`](./firestore.rules) → **Publish**.
   These rules mean a signed-in user can only ever read or write their own notes.

That's it for the backend. There are no Cloud Functions, no server, and no third-party APIs.

---

## 2. Run it locally

Because the app uses ES modules, open it through a local web server — not by double-clicking
`index.html` (the `file://` protocol blocks module imports).

```bash
python3 -m http.server 5173
# then open http://localhost:5173
```

Any static server works: `npx serve`, VS Code Live Server, etc. `localhost` is already an
authorised domain in Firebase Auth, so both email and Google sign-in work out of the box.

---

## 3. Deploy to Vercel

1. Push this repo to GitHub (already done if you cloned it from there).
2. Go to [vercel.com/new](https://vercel.com/new) and **Import** the repository.
3. Settings on the import screen:
   - **Framework preset:** `Other`
   - **Build command:** leave empty
   - **Output directory:** leave empty (or `.`)
   - **Install command:** leave empty
4. Click **Deploy**. The site is live in ~20 seconds.

### One post-deploy step (important)

Google sign-in only works on domains Firebase trusts. After your first deploy:

1. Copy your Vercel URL, e.g. `https://keepr-abc.vercel.app`.
2. Firebase console → **Authentication → Settings → Authorized domains → Add domain**,
   and add that hostname (no `https://`).

Email/password sign-in works without this step; the Google popup returns
`auth/unauthorized-domain` until you add it. Every preview deployment gets a different
hostname — add the ones you use, or stick to the production domain.

---

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `/` | Focus the search box |
| `n` | Start a new note |
| `Enter` on a focused card | Open the note editor |
| `Esc` | Close the editor, menu, or mobile sidebar |
| `Enter` in a label field | Add the label |

---

## Notes on the design

- **The name.** Keepr, not "Keep clone" — it is its own app. The interaction model is
  familiar to anyone who has used Google Keep, and that is the only debt it owes.

- **No build step, on purpose.** The whole app is three files served as-is; Vercel just
  serves static assets. Firebase SDK v10 modules load from the gstatic CDN.
- **Realtime, not refetch.** One `onSnapshot` listener per signed-in user drives the UI,
  so a change on your phone shows up on your laptop instantly.
- **Colours are CSS variables.** Each note colour sets `--note-bg` / `--note-ink`, which
  the card, composer, and editor all read — one class, consistent colour everywhere.
- **Rendering is a full re-render of the grid** on every change. Simple and predictable;
  it comfortably handles hundreds of notes. If you ever need thousands, switch to keyed
  DOM diffing.
- **The Firebase web config is public.** It identifies your project, not your data.
  Security comes from the rules in `firestore.rules`, which scope every document to its owner.

---

## Ideas for extending it

- Reminders (a `remindAt` timestamp plus a client-side timer)
- Drag to reorder pinned notes (store a `position` field)
- Share a note by generating a public read-only doc id
- Import the JSON export back into the app
- Collaborative notes with a `members` array in the rules

---

## License

MIT — use it, fork it, ship it.
