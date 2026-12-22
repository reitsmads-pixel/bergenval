# Bergenval – herinneringe vir die boek

A small family site where everyone can answer questions about Bergenval and
upload photos, so the stories can be turned into a book.

| Page | What it is |
| --- | --- |
| `index.html` | Welcome page |
| `herinneringe.html` | The 19 questions (autosaves on the device, can be re-sent) |
| `fotos.html` | Photo/video upload with a caption |
| `album.html` | The album: every uploaded photo, open to everyone with the family PIN |
| `skrywer.html` | For the writer, behind a login: every answer (per person or per question), text download, all photos. Not linked from the menu. |

## Settings

- **PIN** – `SITE_PIN` at the top of `app.js`.
- **Questions** – `AFDELINGS` in `app.js`. Wording can be edited; never change or reuse an `id`.
- **Photos** – stored in Cloudinary (`CLOUDINARY_*` in `app.js`).
- **Answers and photo captions** – stored in Firestore. The Firebase settings are
  Netlify environment variables (`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`,
  `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`,
  `FIREBASE_APP_ID`) that `build.sh` writes into `app.js`.

## One-time Firebase setup

1. **Create the writer's login.** Firebase console → Authentication → Sign-in method →
   enable **Email/Password**. Then Authentication → Users → **Add user** with your
   email address and a password. Copy the **User UID** shown in the list.
2. **Set the Firestore rules** (Firestore Database → Rules). Add these inside
   `match /databases/{database}/documents { ... }`, with your UID pasted in:

```
match /bergenval_herinneringe/{id} {
  // The family can send and re-send answers; only the writer can read them.
  allow create, update: if true;
  allow read: if request.auth != null && request.auth.uid == "PASTE-YOUR-UID-HERE";
}
match /bergenval_fotos/{id} {
  // The album is open to everyone.
  allow read, create: if true;
}
```

3. If the site runs on a custom domain, add it under Authentication → Settings →
   Authorized domains.

If you sign in on `skrywer.html` before step 2 is done, the page shows your UID
and tells you the rules still need it.

The rule names one UID on purpose: with Email/Password enabled anyone can create
an account, so "any signed-in user" would not keep the answers private.

The PIN screen only keeps casual visitors out of the family pages; the photos in
the album are not secret from someone who has the link and PIN.
