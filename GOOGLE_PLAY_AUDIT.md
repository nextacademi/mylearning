# Next Academy: Google Play Publishing Audit

App: **Next Academy** · Package: `sg.nextacademy.app` · Website: https://nextacademy.sg
Audit date: 17 December 2026

**How to use this file:** work top to bottom. Part A are things you must do in Play Console (copy-paste answers are given). Part B are code or website gaps (some blockers). Part C is the release checklist.

**Scope and honesty note:** this audit is based on the source code, the live website and the Android project. I did not open your Play Console, and I did not re-read Google's policy pages today. Play policies change often, so when Play Console shows a warning that differs from this file, **Play Console wins**. Items marked `VERIFY` were not confirmed in code.

---

## 0. Summary

| # | Area | Status |
|---|------|--------|
| 1 | Target API level (36) | OK |
| 2 | Permissions | OK (2 unused biometric permissions, optional to remove) |
| 3 | HTTPS / network security | OK |
| 4 | Privacy policy URL | OK, live |
| 5 | In-app privacy disclosure | OK |
| 6 | Account deletion (in app) | OK |
| 7 | Account deletion web URL | **DONE: `/delete-account` created (deploy it)** |
| 8 | Google sign-in method | OK (native; fixed) |
| 9 | Play signing SHA-1 in Firebase | **TODO (you)** |
| 10 | Data safety form | **TODO (answers in section A3)** |
| 11 | WebView / wrapper ("minimum functionality") risk | Medium risk, see A6 |
| 12 | User-generated content (chat) | **Gap: no report/block, see B1** |
| 13 | QR scanner (camera) in the app | **Does not work in the app yet, see B2** |
| 14 | Payments policy | OK (no in-app payments) `VERIFY` shop items |
| 15 | AI content policy | Not applicable (assistant is rule-based) `VERIFY` |
| 16 | Google OAuth consent screen status | `VERIFY` must be "In production" |

---

## Part A: Play Console tasks

### A1. App content: basic declarations

| Section | Answer |
|---|---|
| Privacy policy | `https://nextacademy.sg/privacy` |
| App access | "All or some functionality is restricted". Add instructions (see A2) |
| Ads | **No**, the app contains no ads |
| Content rating | Complete the IARC questionnaire (see A4) |
| Target audience | **13+ (13-15, 16-17, 18+)**. Do **not** select under 13, and do not opt into Families |
| News app | No |
| COVID-19 app | No |
| Government app | No |
| Financial features | None (no loans, banking, crypto, or payments in the app) |
| Health apps | Not a health app. (Blood group is an optional profile field; declare it only in Data safety.) |
| Data safety | See A3 |
| Account deletion | Yes, users can delete. URL: `https://nextacademy.sg/delete-account` |

Why 13+: your privacy policy says some learners are under 18 and need guardian consent. Selecting under-13 triggers Google's Families policy and extra requirements you don't meet.

### A2. App access (reviewer instructions)

The reviewer will land on a login screen. You said you will handle test access yourself. In the **App access** form, either give a reviewer login or write something like:

> Most features require an account. Create a free account on the Register tab or sign in with Google. Content is shown according to the account's role (Student, Teacher, Admin).

Leave exact credentials as your decision. Missing access instructions is a common reason for rejection.

### A3. Data safety form: recommended answers

**Collects data:** Yes. **Shares data with third parties:** No. Firebase/Google, Upstash and Resend only process data on your behalf (service providers), which Play does **not** count as "sharing". **Data encrypted in transit:** Yes (HTTPS). **Users can request deletion:** Yes, URL `https://nextacademy.sg/delete-account`.

| Data type (Play category) | Collected | Required or optional | Purpose |
|---|---|---|---|
| Personal info: Name | Yes | Required | App functionality, Account management |
| Personal info: Email address | Yes | Required | App functionality, Account management, Communications |
| Personal info: User IDs | Yes | Required | App functionality, Account management |
| Personal info: Address | Yes | Optional | App functionality |
| Personal info: Phone number | Yes | Optional | App functionality, Communications |
| Personal info: Race and ethnicity | Yes | Optional (user types it) | App functionality |
| Personal info: Political or religious beliefs (religion) | Yes | Optional (user types it) | App functionality |
| Personal info: Other info (date of birth, gender, nationality, short bio, interests, emergency contact) | Yes | Optional | App functionality |
| Health and fitness: Health info (blood group) | Yes | Optional | App functionality |
| Financial info: Purchase history and other financial info (fee records, invoices, receipts, order history; **no card numbers**) | Yes | Required for enrolled learners | App functionality, Account management |
| Photos and videos: Photos (profile photo, uploaded images) | Yes | Optional | App functionality |
| Files and docs (uploaded assignments and documents) | Yes | Optional | App functionality |
| Messages: Other in-app messages (chat, contact form, appointment notes) | Yes | Optional | App functionality, Communications |
| App activity: App interactions and other user-generated content (assignments, exam results, attendance, pages opened) | Yes | Required | App functionality |
| Location | **No** | n/a | n/a |
| Audio, contacts, calendar, web browsing history | **No** | n/a | n/a |
| Device or other IDs / advertising ID | **No** | n/a | n/a |
| Crash logs / diagnostics | **No** (no crash reporter was found) `VERIFY` | n/a | n/a |

Notes:
- Do **not** mark any data as used for **Advertising or marketing**, **Fraud prevention** or **Analytics**, unless you add an analytics tool. I found no analytics SDK in the code (`NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` is in the env, but no `getAnalytics` call exists). `VERIFY`
- Camera: QR scanning is processed on the device and nothing is uploaded, so it is not a data collection.
- Keep Data safety identical to the privacy policy. If you edit one, update the other.
- Race/ethnicity, religion and blood group are sensitive categories. Mention that they are optional and only stored if the user enters them (your policy already says this).

### A4. Content rating (IARC questionnaire)

| Question area | Answer |
|---|---|
| Violence, blood, fear, sex, nudity, drugs, gambling, profanity | No |
| Do users interact or exchange content? | **Yes** (chat between members) |
| Is user location shared with other users? | No |
| Can users make digital purchases? | No |
| App type | Education / reference |

Expect a low rating (e.g. Everyone / 3+) with the "Users Interact" notice.

### A5. Store listing

- **Name:** Next Academy (max 30 characters). **Short description** max 80, **full description** max 4000.
- **Icon:** 512×512 PNG, max 1 MB. Your logo works. Export it from your original artwork.
- **Feature graphic:** 1024×500 JPG/PNG (required).
- **Screenshots:** at least 2 phone screenshots (take them from the emulator). Show real app screens only.
- **Contact email:** `nextacademi@gmail.com`, **website:** `https://nextacademy.sg`.
- Don't write "#1", "best", "free" claims you can't back, don't stuff keywords, don't mention other apps or Google Play ratings in the text.
- The developer account name should match the brand "Next Academy" (impersonation policy).

### A6. WebView / "wrapper app" policy: the main review risk

Play rejects apps whose main function is just opening a website ("Minimum functionality / WebView spam") or a site you don't own. Your position is fairly strong:

- You own `nextacademy.sg`, and it is a real service (courses, My Learning portal, attendance, exams, certificates, chat, shop).
- The app adds native pieces: native Google sign-in, secure file upload and download handling, offline and error screens, deep links, and a first-launch data disclosure.

How to lower the risk further:
1. Describe the app as a learning portal for enrolled students and staff, not as a "website app".
2. Make sure the Play developer account owner matches the website owner (same business name and contact email).
3. If Play still rejects, the cheapest native additions are **push notifications** (Firebase Cloud Messaging) for events and announcements, and fixing the camera QR scanner (B2).
4. In the review notes, state that you own the website and that the app provides the member portal.

### A7. Sign in with Google (Google Cloud / Firebase)

1. **Add fingerprints in Firebase** (project `mynextlms` → app `sg.nextacademy.app`): your **upload key** SHA-1 and SHA-256, and the **Play App Signing** SHA-1 and SHA-256 (Play Console → Test and release → App integrity → App signing key certificate). **Without the Play signing SHA-1, Google login will fail for every Play user.** Then re-download `google-services.json`.
2. **OAuth consent screen** (Google Cloud console → Google Auth Platform): publishing status should be **In production**, with app name, logo, `nextacademy.sg` as an authorized domain, privacy policy `https://nextacademy.sg/privacy`. If it is still in "Testing", only listed test users can sign in. `VERIFY`
3. Only basic scopes (email, profile, openid) are used, so no Google verification review should be needed.
4. Follow Google's brand rules for the Google button (official logo, correct wording such as "Sign in with Google" or "Continue with Google").

---

## Part B: Code and website gaps

### B1. User-generated content (chat): BLOCKER-LEVEL RISK

Chat exists (`components/chat/*`). I found only *Leave group* and *Delete conversation*. I found **no way to report a message or user, and no way to block a user**.

Play's User Generated Content policy asks apps with user-to-user messaging for:
1. **Terms of use / community rules** that prohibit objectionable content, and a way to accept them.
2. **A report mechanism** in the app for messages and users.
3. **A block mechanism** for users.
4. **Moderation**: remove content and act on offenders in reasonable time (Admin/Director tools).
5. Safeguards for minors (some learners are under 18). Messaging with strangers is a higher risk. If chat is only among people inside the same institution, say so in your review notes.

Minimum to implement: a "Report" action on messages and user profiles that records the report (and optionally emails `nextacademi@gmail.com`), a "Block user" action, and a short rules notice. I can build this next if you want.

### B2. QR scanner will not work inside the Android app

The website's attendance scanner (`html5-qrcode`) uses the camera. The Android app declares **no `CAMERA` permission** and has **no `onPermissionRequest` handler**, so the camera cannot open inside the app. Teacher/Admin attendance scanning will fail in the app.

Fix: add `<uses-permission android:name="android.permission.CAMERA" />`, `<uses-feature android:name="android.hardware.camera" android:required="false" />`, request the runtime permission, and grant the web request in `WebChromeClient.onPermissionRequest` only for `nextacademy.sg`. If you add this, keep the privacy policy's "camera" section (it already mentions scanning QR codes) and nothing else changes in Data safety. If you don't fix it, hide the scanner in the app.

### B3. Account deletion

- In app and website: Settings → Delete account (`/api/profile/delete-account`). Done.
- **Web URL: created `app/delete-account/page.js` → `https://nextacademy.sg/delete-account`.** It explains self-deletion, an email request path for people who can't sign in, what is deleted, and what may be kept. It is also in the sitemap. It becomes available once you merge and deploy this change. Test it by opening the URL in a private window before you enter it in Play Console.
- Play requires that data be deleted when a user requests it. Your page says some records are kept for training, certificate and accounting duties. That is acceptable if it matches your privacy policy and the retention period is stated. Consider stating a retention period.

### B4. Permissions (optional clean-up)

Declared: `INTERNET`, `ACCESS_NETWORK_STATE`. The Google sign-in library also adds `USE_BIOMETRIC` and `USE_FINGERPRINT`, which the app does not use. They are normal permissions and need no declaration, but you can remove them. In `AndroidManifest.xml` add the `tools:node="remove"` entries:

```xml
<uses-permission android:name="android.permission.USE_BIOMETRIC" tools:node="remove" />
<uses-permission android:name="android.permission.USE_FINGERPRINT" tools:node="remove" />
```

### B5. Payments policy

I found no payment processor in the code (no Stripe, etc.). Fees are recorded by staff and the shop places orders without in-app payment. Play Billing is required only for **digital goods or features consumed inside the app**. Physical goods and in-person training are exempt. `VERIFY` that shop products are physical items and that no online course content is sold through the website to app users. If you sell digital access, it must use Play Billing or you must not offer it in the app.

### B6. AI assistant

The floating assistant answers from a local rule engine (`lib/ai-assistant/engine`, `queryEngine`); I found no generative AI provider call. Play's AI-Generated Content policy then does not apply. `VERIFY` If you later connect a generative model, you must add an in-app way to report offensive AI answers.

### B7. Facebook login

The Facebook button was removed in branch `fix/hide-facebook-login`. It disappears from the live site and the app after that branch is merged and App Hosting rolls it out.

### B8. Other technical points (no action needed)

- `targetSdk` and `compileSdk` are 36. Native code: only AndroidX `libandroidx.graphics.path.so`, so the 16 KB page-size rule is low risk (Play's pre-launch report will confirm).
- Cleartext traffic is blocked, Safe Browsing is on, WebView debugging is off, backups are disabled.
- Data you store (Firestore) is behind rules in `firestore.rules` and `storage.rules`. Keep them restrictive.

---

## Part C: Release checklist

1. Merge and deploy the website changes (Google sign-in code, Facebook removal, `/delete-account`). Confirm `https://nextacademy.sg/delete-account` and `/privacy` load without signing in.
2. Add upload-key and Play-signing fingerprints to Firebase (A7). Re-download `google-services.json` and replace `NextApps/app/google-services.json`.
3. Increase `versionCode` for each upload (currently 1, `versionName` 1.0).
4. Build the **release Android App Bundle** with your upload key, using Android Studio's JDK (JDK 26 breaks the Java compile step):
   ```
   export KEYSTORE_PATH=/path/to/upload-key.jks STORE_PASSWORD=... KEY_PASSWORD=...
   ./gradlew -Dorg.gradle.java.home="/Applications/Android Studio.app/Contents/jbr/Contents/Home" :app:bundleRelease
   ```
   Output: `app/build/outputs/bundle/release/app-release.aab`. Enrol in **Play App Signing** when you upload the first bundle.
5. Fill in all App content forms (A1 to A4), the store listing (A5), and set the countries.
6. Upload to the **Internal testing** track first and test: install from Play, Google sign-in, email sign-in, file upload, download, deep links, delete account.
7. Check Play Console's **Pre-launch report** and **Policy status** for warnings. Fix anything shown.
8. Submit for production review. Your account is old, so the new-account "closed testing with 12 testers for 14 days" rule should not apply. Confirm in Console.
9. If Play Console shows an **Android developer verification** prompt for your account, complete it. This is being rolled out region by region (including Singapore), so check that no verification banner is open.

## Priority order

1. **Play signing SHA-1 in Firebase** (A7). Login breaks without it.
2. **Chat report/block** (B1). Highest policy risk.
3. **Data safety + deletion URL + app access** (A1, A3, B3).
4. **Camera/QR fix or hide the scanner** (B2).
5. Everything else.
