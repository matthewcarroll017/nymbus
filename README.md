# Payment Assist

> Nymbus take-home assignment — a small fintech tool, "I can't make my payment," that helps a borrower figure out what options they have for an upcoming missed payment.

**Live demo:** https://nymbus-rho.vercel.app

---

## 1. What I built and why

<!--
TODO (your voice): 1–2 short paragraphs. The facts below are accurate starting points —
rewrite them in your words and add the "why this matters" that only you can speak to.
-->

Payment Assist is a client-side web app for a borrower with an **auto or personal loan** who knows they can't make an upcoming payment and doesn't know what to do next. It walks them through a short questionnaire, runs their answers through a deterministic eligibility and financial-impact engine, and returns a **ranked set of relief options** — each with the real calculated cost (added interest, new payoff date, fees) and a plain-language explanation.

**The problem it solves:** <!-- TODO (your voice): what's broken today for this borrower, and why a generic search / chatbot / call-center path falls short. -->

**Who the user is:** the borrower (primary). <!-- TODO (your voice): note any secondary users you designed for, e.g. the back-office/loan-officer path, and the embedded-in-digital-banking future context. -->

**Why it's more than a chatbot:** the numbers are computed by a deterministic engine, not the LLM — so the same answers always produce the same options and the same figures. <!-- TODO (your voice): expand on the differentiation you set out to prove. -->

---

## 2. APIs integrated and how they serve the product

**Groq API (LLM) — narrative generation.**
- Model: `openai/gpt-oss-20b`, hosted by Groq (OpenAI-compatible chat-completions endpoint).
- Role: it writes **only the plain-language narrative** for each recommended option — the "what this means and why it's suggested for you" prose. It does **not** decide eligibility or compute any figures.
- How it serves the product: it turns structured, deterministic output into warm, readable guidance for a stressed borrower, while the trustworthy parts (which options, what they cost) stay in code.
- Graceful degradation: if the key is missing or a request fails/times out, each option falls back to a built-in deterministic description. The questionnaire, eligibility results, financial figures, and submission flow all keep working.

<!-- TODO (your voice): add anything about prompt design or the "speaking on behalf of a financial institution / within regulations" framing you wanted. -->

*(No core-banking API is integrated. The submission step is a stubbed integration — confirmed in-app, not transmitted — with the architecture set up for a future real integration.)*

---

## 3. Running it locally

**Prerequisites:** Node.js 18 or newer.

```bash
cd payment-assist-app
npm install
cp .env.example .env     # then edit .env and add your key
npm run dev
```

`.env` lives in `payment-assist-app/` and holds one variable:

```
VITE_GROQ_API_KEY=your_key_here
```

Get a free key at [console.groq.com](https://console.groq.com). The app runs **without** a key — narratives won't load, but everything else works.

> **Security note:** `VITE_`-prefixed variables are inlined into the client bundle at build time, so this key is visible to anyone who loads the site. That's acceptable for a short-lived demo; treat the key as public and rotate/revoke it afterward. A production build would proxy the Groq call through a server that holds the key.

### Deploying (Vercel)

The app is a static Vite SPA living in the `payment-assist-app/` subdirectory.

1. Import the GitHub repo at [vercel.com](https://vercel.com) (Continue with GitHub).
2. Set **Root Directory** to `payment-assist-app` (critical — the app isn't at the repo root).
3. Framework auto-detects as **Vite**; leave build command (`npm run build`) and output (`dist`) at defaults.
4. Add an environment variable **`VITE_GROQ_API_KEY`**.
5. Deploy. Every push to `main` redeploys automatically.

`vercel.json` includes an SPA rewrite so deep links (e.g. `/results/skip-a-pay`) resolve to `index.html` instead of 404ing.

---

## 4. Product decisions and reasoning

<!--
TODO (your voice): this section is the heart of the write-up. Below are the decisions
on record from how the app was actually built — keep the ones you want, rewrite in your
voice, and add the reasoning that was yours. Trim anything that doesn't earn its place.
-->

- **Scoped to auto + personal loans, high-fidelity demo with a stubbed integration.** <!-- TODO: why this scope for the time budget; why depth over breadth. -->
- **Deterministic engine for eligibility and math; LLM for tone only.** The things a borrower must be able to trust (which options, what they cost) are pure functions; the LLM only phrases them. <!-- TODO: your reasoning. -->
- **Plain-language, non-judgmental content ("bed-side manner").** <!-- TODO: your reasoning on tone and why it matters for a stressed user. -->
- **Minimal-friction flow.** Shortened the questionnaire and used progressive disclosure so follow-up questions appear only when an option needs them. <!-- TODO: your reasoning. -->
- **Figures shown deterministically on each option card; narrative kept separate.** Avoided having the LLM restate numbers so the summary can't drift from the computed values. <!-- TODO: your reasoning. -->
- **Graceful LLM degradation over hard dependency.** <!-- TODO: your reasoning. -->
- **No backend; `localStorage` for submitted requests.** <!-- TODO: your reasoning / the future-integration path. -->

---

## 5. What I'd change or add with more time

<!-- TODO (your voice): your real list. Starters you can keep or cut: -->

- **Server-side proxy for the Groq key** so it's never exposed in the client bundle.
- **Real core-banking integration** behind the stubbed submission step.
- <!-- TODO: your own items — e.g. accessibility audit, more loan types, saving/resuming a session, analytics, A/B on the landing page, localization. -->

---

# Reference

## Tech stack

- React 18, Vite, TypeScript
- Tailwind CSS
- React Router
- Vitest, React Testing Library, and fast-check (property-based tests)
- Groq API (`openai/gpt-oss-20b`) for narratives

## Scripts

Run from `payment-assist-app/`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run test` | Run unit and component tests once with Vitest |
| `npm run build` | Type-check and create a production build in `dist/` |
| `npm run lint` | Run oxlint |

## Project structure

```
payment-assist-app/src/
â”œâ”€â”€ engine/       Eligibility engine, financial calculator, Groq client (+ tests)
â”œâ”€â”€ pages/        Route-level pages: welcome, questionnaire, results, option detail, submit, confirmation, pending requests
â”œâ”€â”€ components/   UI building blocks
â”‚   â”œâ”€â”€ layout/         App shell and navigation bar
â”‚   â”œâ”€â”€ questionnaire/  Questionnaire step components and form fields
â”‚   â”œâ”€â”€ results/        Option cards, impact badges, narrative block
â”‚   â””â”€â”€ shared/         Progress bar, spinner, back/restart buttons, route guard
â”œâ”€â”€ context/      App-wide state (AppContext)
â”œâ”€â”€ config/       Eligibility rules and thresholds
â”œâ”€â”€ utils/        Shared helper functions
â”œâ”€â”€ test/         Test setup
â””â”€â”€ types.ts      Shared TypeScript types
```

## Architecture notes

- Client-side only; there is no backend.
- Eligibility rules and financial calculations are pure, deterministic functions, so the same answers always produce the same options and numbers.
- Groq is used only to write narrative text. If the key is missing or a request fails, the app falls back gracefully and everything else keeps working.
- Submitted requests persist to `localStorage`.
- `VITE_` environment variables are embedded in the client bundle, so the Groq key is visible to anyone using the app. Acceptable for a demo; in production, proxy the request through a server that holds the key.

## Spec

The spec for this feature is in `.kiro/specs/payment-assist/`:

- `requirements.md`
- `design.md`
- `tasks.md`
