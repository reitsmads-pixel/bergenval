# Bergenval – herinneringe vir die boek

A small family site where everyone can answer questions about Bergenval and
upload photos, so the stories can be turned into a book.

| Page | What it is |
| --- | --- |
| `index.html` | Welcome page |
| `herinneringe.html` | The 19 questions (autosaves on the device, can be re-sent) |
| `fotos.html` | Photo/video upload with a caption, plus the shared gallery |
| `skrywer.html` | For the writer: every answer (per person or per question), text download, all photos. Not linked from the menu. |

## Settings

- **PIN** – `SITE_PIN` at the top of `app.js`.
- **Questions** – `AFDELINGS` in `app.js`. Wording can be edited; never change or reuse an `id`.
- **Photos** – stored in Cloudinary (`CLOUDINARY_*` in `app.js`).
- **Answers and photo captions** – stored in Firestore. The Firebase settings are
  Netlify environment variables (`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`,
  `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`,
  `FIREBASE_APP_ID`) that `build.sh` writes into `app.js`.

## Firestore rules

The site uses two collections. They must be allowed in the Firestore rules
(Firebase console → Firestore Database → Rules):

```
match /bergenval_herinneringe/{id} {
  allow read, create, update: if true;
}
match /bergenval_fotos/{id} {
  allow read, create: if true;
}
```

The PIN screen only keeps casual visitors out; anyone with the link and PIN can
read what has been sent in.
