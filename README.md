# Bergenval – herinneringe vir die boek

An internal family site where everyone can answer questions about Bergenval and
upload photos.

| Page | What it is |
| --- | --- |
| `index.html` | Welcome page |
| `herinneringe.html` | The 19 questions (autosaves on the device, can be re-sent) |
| `fotos.html` | Photo/video upload with a caption |
| `album.html` | The album: every uploaded photo, open to everyone with the link |
| `skrywer.html` | For the writer, behind a password: every answer (per person or per question), text download, all photos. Not linked from the menu. |

## Settings

- **Writer's password** – `WRITER_PASSWORD_SHA256` at the top of `app.js` (instructions there).
- **Questions** – `AFDELINGS` in `app.js`. Wording can be edited; never change or reuse an `id`.
- **Photos** – stored in Cloudinary (`CLOUDINARY_*` in `app.js`).
- **Answers and photo captions** – stored in Firestore. The Firebase settings are
  Netlify environment variables (`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`,
  `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`,
  `FIREBASE_APP_ID`) that `build.sh` writes into `app.js`.

## One-time Firebase setup

The site uses two Firestore collections. Add these rules (Firebase console →
Firestore Database → Rules) inside `match /databases/{database}/documents { ... }`:

```
match /bergenval_herinneringe/{id} {
  allow read, create, update: if true;
}
match /bergenval_fotos/{id} {
  allow read, create: if true;
}
```

The writer's password only hides `skrywer.html`. The answers themselves are
readable by anyone who queries the database directly, so treat them as
"private from casual visitors", not as secret.

The family pages have no password: anyone with the link can answer the
questions, upload photos and see the album. Search engines are told not to
index the site.
