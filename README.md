This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.




# CallGuard Live

**Real-Time AI Voice-Scam & Digital Arrest Behavioral Shield**

CallGuard Live is a real-time anti-vishing web dashboard built to detect social engineering calls—such as fake CBI/police "digital arrest" threats, bank KYC/OTP traps, and code-mixed Tamil/English scam calls—while giving the caller's target clear counter-scripts, indicator extraction, and India-specific reporting workflows before money leaves the account.

**Live Demo:** https://callguard-live.vercel.app  
**Repository:** https://github.com/Karthik-03901/Call-Guard---Realtime-AI-Voice-Scam-Shield

## Key Features

- **Dual-Layer Hybrid Detection:** Combines a client-side `0ms` instant keyword pre-filter (English, Romanized Tanglish, and Tamil Unicode triggers) with live behavioral scoring powered by `gemini-3.5-flash-lite`.
- **4-Stage Social Engineering Kill-Chain Tracker:** Tracks escalation across `Hook (Fake Identity)` -> `Urgency & Fear` -> `Isolation` -> `Financial / OTP Trap`, complete with a live Threat Timeline graph and inline transcript red-flag highlighting.
- **Bilingual Live Speech & Tamil Coach (`en-IN` / `ta-IN`):** Transcribes microphone audio via the Web Speech API. When `ta-IN` mode is active or Tamil speech is detected, the **Say This Right Now** panel generates firm, polite spoken Tamil counter-scripts (with `Copy` and `Speak` TTS fallback) while keeping the SOC behavioral assessment and tactic labels in English.
- **1-Click Demo Simulator (with Live Voice TTS):** Test immediately without a microphone using `Scenario A: Digital Arrest`, `Scenario B: Bank KYC / OTP`, and `Scenario C: Safe Delivery`.
- **Family Guardian Shield:** Displays armed trusted-contact standby status and triggers the alert dispatch workflow when risk reaches `>= 75%`.
- **Client-Side IoC Extractor:** Automatically parses phone numbers, UPI IDs, URLs/domains, and remote-access apps (`AnyDesk`, `TeamViewer`, `RustDesk`, `QuickSupport`, `UltraViewer`, `AirDroid`) from call transcripts while filtering out timestamps and email addresses.
- **India-Specific Response & Reporting Hub:**
  - **Export 1930 Report:** Generates a structured incident report for financial fraud (`1930` / `cybercrime.gov.in`).
  - **Chakshu Draft (No-Loss Calls):** Builds an editable, plain-English 30–500 character sanitized summary with a suggested reporting category for suspected fraud calls on **Sanchar Saathi Chakshu** (`sancharsaathi.gov.in/sfc/`).
  - **Official Verification Links:** Quick links to **CBI / ABHAY** (`cbi.gov.in`) notice verification, **Chakshu**, and **cybercrime.gov.in**.

## Tech Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS
- **Speech & Audio:** Web Speech API (`en-IN`, `ta-IN`), Web Speech Synthesis fallback + `/api/tts`
- **AI Engine:** Google Gemini (`gemini-3.5-flash-lite`) via dynamic `/api/analyze` route
- **Hosting:** Vercel (`/` static build at `28.5 kB`; `/api/analyze` and `/api/tts` dynamic)

## Local Setup

```bash
git clone [https://github.com/Karthik-03901/Call-Guard---Realtime-AI-Voice-Scam-Shield.git](https://github.com/Karthik-03901/Call-Guard---Realtime-AI-Voice-Scam-Shield.git)
cd Call-Guard---Realtime-AI-Voice-Scam-Shield
npm install