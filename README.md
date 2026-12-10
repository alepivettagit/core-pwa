# Core — Gestionale Personale Unificato (PWA)

**Core** è una Progressive Web App (PWA) installabile su smartphone e desktop per gestire in un unico spazio **Impegni** (con categorie colorate), **Liste** condivise, **Portafoglio**, **Benessere** (Palestra, Peso, Nutrizione) e un **Assistente IA** vocale/testuale.

Ogni utente può scaricare il codice e collegarlo al **proprio progetto Firebase** e alla **propria chiave API Gemini** (opzionale).

---

## Requisiti

- [Node.js](https://nodejs.org/) **18+** (incluso `npm`)
- [Git](https://git-scm.com/)
- Un account Google gratuito per **Firebase** (piano Spark gratuito)
- *(Opzionale)* Un account **Google AI Studio** per le funzionalità IA (Assistente Core, Scanner Scontrini, Scanner Cibo)

---

## 1. Scarica il progetto

```bash
git clone https://github.com/alepivettagit/core-pwa.git
cd core-pwa
npm install
```

---

## 2. Crea e configura il tuo Firebase

1. Vai su [Firebase Console](https://console.firebase.google.com/) e clicca **Aggiungi progetto** (puoi disattivare Google Analytics se non ti serve).
2. **Attiva Authentication**:
   - Nel menu laterale apri **Build → Authentication → Inizia**.
   - Nella scheda **Sign-in method**, attiva **Email/Password** (e facoltativamente **Google**).
3. **Attiva Cloud Firestore**:
   - Nel menu laterale apri **Build → Firestore Database → Crea database**.
   - Scegli una località (es. `eur3 (europe-west)`) e avvia in **modalità produzione** (le regole di sicurezza verranno pubblicate al passo 5 tramite `firestore.rules`).
4. **Registra la Web App**:
   - Dalla panoramica del progetto clicca sull'icona **Web (`</>`)**, assegna un nome (es. `Core`) e registra l'app.
   - Copia i 6 valori di `firebaseConfig`:
     - `apiKey`
     - `authDomain`
     - `projectId`
     - `storageBucket`
     - `messagingSenderId`
     - `appId`

---

## 3. Crea la chiave API Gemini *(Opzionale)*

Se vuoi usare le funzionalità IA (**Assistente Core** vocale/testuale, **Scanner Scontrini**, **Scanner Cibo**):

1. Vai su [Google AI Studio](https://aistudio.google.com/) e accedi con il tuo account Google.
2. Apri **Get API key → Create API key** e seleziona il tuo progetto Google Cloud/Firebase (oppure creane uno nuovo).
3. Copia la chiave generata (`VITE_GEMINI_API_KEY`).

> **Consiglio di sicurezza**: prima di pubblicare l'app online, limita la chiave API su Google Cloud Console impostando una restrizione **HTTP Referrer** sul tuo dominio Firebase (`https://IL_TUO_PROJECT_ID.web.app/*`).

---

## 4. Configura le tue variabili locali

Crea i file di configurazione locali partendo dai template inclusi nel repository (entrambi sono già ignorati da `.gitignore` e non verranno mai caricati su Git):

**Su Windows (PowerShell):**
```powershell
Copy-Item .env.example .env.local
Copy-Item .firebaserc.example .firebaserc
```

**Su macOS / Linux:**
```bash
cp .env.example .env.local
cp .firebaserc.example .firebaserc
```

1. Apri **`.env.local`** e inserisci le tue chiavi Firebase (e, se vuoi, la tua `VITE_GEMINI_API_KEY`):
   ```env
   VITE_FIREBASE_API_KEY=la_tua_api_key
   VITE_FIREBASE_AUTH_DOMAIN=il_tuo_progetto.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=il_tuo_progetto
   VITE_FIREBASE_STORAGE_BUCKET=il_tuo_progetto.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=il_tuo_sender_id
   VITE_FIREBASE_APP_ID=il_tuo_app_id

   # Opzionale (IA)
   VITE_GEMINI_API_KEY=la_tua_chiave_gemini
   VITE_GEMINI_MODEL=gemini-3.5-flash-lite
   ```
2. Apri **`.firebaserc`** e sostituisci `IL_TUO_FIREBASE_PROJECT_ID` con il tuo `projectId` Firebase:
   ```json
   {
     "projects": {
       "default": "il_tuo_progetto"
     }
   }
   ```

---

## 5. Avvia in locale e pubblica su Firebase

### Test in locale
```bash
npm run dev
```
Apri l'indirizzo mostrato nel terminale (es. `http://localhost:5173`) e registrati con il tuo account.

### Pubblicazione (Deploy) su Firebase Hosting & Firestore
1. Accedi a Firebase dal terminale:
   ```bash
   npx firebase-tools login
   ```
2. Pubblica le regole di sicurezza e gli indici di Firestore:
   ```bash
   npx firebase-tools deploy --only firestore
   ```
3. Genera la build di produzione e pubblica il sito su Firebase Hosting:
   ```bash
   npm run build
   npx firebase-tools deploy --only hosting
   ```

Al termine riceverai l'URL pubblico della tua istanza (`https://il_tuo_progetto.web.app`), che potrai installare come **PWA** su iPhone (Safari → Condividi → *Aggiungi alla schermata Home*) e su Android/Desktop (Chrome → *Installa app*).

---

## Comandi Utili

- `npm run dev` — Avvia il server di sviluppo locale
- `npm test` — Esegue la suite di test unitari (`vitest`)
- `npm run build` — Compila TypeScript, genera i bundle e il Service Worker PWA in `dist/`
