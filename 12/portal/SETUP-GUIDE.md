# CASOR EXCO Portal — Setup Guide

## What you have now
A `/portal` folder with 4 files, meant to sit alongside your existing public site:
- `login.html` — EXCO sign-in page
- `signup.html` — EXCO account creation (with email verification)
- `dashboard.html` — protected page: share Google Drive file links, add/edit/delete records
- `firebase-config.js` — where your Firebase project keys go

Your public site (`index.html`) is untouched. The portal is a separate, gated section.

File sharing works by pasting a Google Drive shareable link rather than uploading through the site, so you only need Authentication and Firestore — **Firebase Storage isn't used and doesn't need to be turned on.**

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com → **Add project** → name it (e.g. `casor-uniport`).
2. In the project, click the **Web (</>)** icon to register a web app → copy the `firebaseConfig` object it gives you.
3. Paste those values into `firebase-config.js`, replacing the placeholders.

## 2. Turn on the services you need
In the Firebase Console sidebar:
- **Authentication** → Sign-in method → enable **Email/Password**.
- **Firestore Database** → Create database → start in **production mode**.

## 3. Lock down access (important)

⚠️ **Bug found and fixed here:** the rules that were originally in this
guide (`allow read, write: if request.auth != null;`) only check that
*someone* is logged in — they don't check *who*. But `login.html`'s and
`signup.html`'s "approval" step both work by writing `status: 'approved'`
to the signed-in user's own profile and just hoping the rules reject
that write for people who shouldn't be approved. With the old rules,
that write **never gets rejected** for anyone. Concretely: anyone could
open `signup.html`, create an account, click the verification link in
their email, and be a fully approved EXCO on their very next check —
no admin ever had to approve them. Worse, because enforcement was only
happening in the page's JavaScript, someone comfortable with browser
dev tools could read/write every file link and record directly,
verified or not, approved or not.

The fix below adds a second collection, `preapproved`, that only *you*
(the admin) can populate from the Firebase Console — a user can only
self-approve if their email is already sitting in that list, closing
the hole. `login.html`, `signup.html`, and `dashboard.html` don't need
any further code changes for this — they already write exactly the
shape of data these rules expect.

In **Firestore → Rules**, use:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isSignedIn() {
      return request.auth != null;
    }
    function isVerified() {
      return isSignedIn() && request.auth.token.email_verified == true;
    }
    function isPreapproved() {
      return exists(/databases/$(database)/documents/preapproved/$(request.auth.token.email));
    }
    function isApprovedExco() {
      return isVerified() &&
        get(/databases/$(database)/documents/excos/$(request.auth.uid)).data.status == 'approved';
    }

    match /excos/{uid} {
      // You can only ever read your own EXCO profile.
      allow read: if isSignedIn() && request.auth.uid == uid;

      // signup.html creates its own profile as 'unverified' — allowed
      // for anyone, since they aren't an EXCO yet at that point.
      allow create: if isSignedIn() && request.auth.uid == uid
                     && request.resource.data.status == 'unverified';

      // The self-approval write (from signup.html's polling loop, or
      // login.html's login-time check) — only succeeds if the account
      // is verified AND the email is on your preapproved list. Covers
      // both existing profiles (update) and an EXCO added directly via
      // Authentication → Users in the Console, who has no profile yet
      // at their first login (create).
      allow create, update: if isVerified() && request.auth.uid == uid
                     && isPreapproved()
                     && request.resource.data.status == 'approved';
    }

    match /files/{fileId} {
      allow read, write: if isApprovedExco();
    }

    match /records/{recordId} {
      allow read, write: if isApprovedExco();
    }

    // Admin-managed allowlist. No one can read or write this from the
    // client — you add entries by hand in the Firebase Console
    // (Firestore → preapproved → Add document → doc ID = the exact
    // email address, any field inside, e.g. { addedBy: "admin" }).
    match /preapproved/{email} {
      allow read, write: if false;
    }
  }
}
```

**To approve an EXCO:**
1. Firestore → `preapproved` → Add document → Document ID: their exact email (e.g. `jane@example.com`) → any field, e.g. `addedBy: "admin"`.
2. They sign up on `signup.html`, verify their email, and they're auto-approved as soon as that happens (or on their next login if they close the tab before it finishes).

This means: only *admin-approved*, signed-in, verified EXCOs can read or write file links/records. The public site itself doesn't touch Firebase, so it's unaffected.

## 4. Deploy
Upload the whole site (public pages + `/portal` folder) to your host as normal. Firebase Hosting also works well and is free for this scale, if you want everything under one roof — ask if you'd like that set up instead of your current host.

## 5. Test it
Visit `yoursite.com/portal/signup.html`, create an account, add your email to `preapproved` in the Firebase Console, verify your email, then sign in at `yoursite.com/portal/login.html` and try sharing a Google Drive link and adding a record.

---

## What's next (not built yet)

**Admin site editor** — letting an admin edit the public-facing pages (text, events, etc.) without touching code. This requires rebuilding `index.html` to pull its content from Firestore instead of being static HTML, plus an admin-only editing screen. It's a meaningful rework of the public site — let me know when you're ready and I'll scope it properly.

**Automated reminders / daily messages** — sending scheduled messages to fellowship members needs:
- A place to store member contact info (with their consent)
- A scheduled job (Firebase Cloud Functions + Cloud Scheduler) that fires at set times
- A delivery channel — pick one:
  - **Email** (simplest, cheap/free at this scale — e.g. via SendGrid or EmailJS)
  - **WhatsApp/SMS** (most students see it fastest, but costs per message via a provider like Twilio)
  - **Push notifications** (free, but only reaches people who've installed the site as an app)

Tell me which channel fits your members best and I'll build that piece next.
