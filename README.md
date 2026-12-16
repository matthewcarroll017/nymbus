# Payment Assist

> Nymbus take-home assignment. PAYMENT ASSIST — a small fintech tool made with Kora AI. Helps borrowers decide what to do and take action when they expect they might miss a payment on their loan.

**Live demo:** https://nymbus-rho.vercel.app

For details on how AI was used, please see COLLABORATION.md for a detailed log of my prompts with Kiro. Claude was also used during discovery and collaborated on what problem to focus on.

---

## 1. What I built and why

Payment Assist is a client-side web app for a borrower with an **auto or personal loan** who knows they can't make an upcoming payment and doesn't know what to do next. It walks them through a short questionnaire, runs their answers through a deterministic eligibility and financial-impact engine, and returns a **ranked set of relief options** — each with the real calculated cost (added interest, new payoff date, fees) and a plain-language explanation.

**The problem it solves:** A borrower knows they're about to miss a payment. They just lost their job. There was a death in the family. Life happened. These are common, stressful situations a borrower can find themselves in, and with how complex certain loan products can be and varied the potential solutions, borrowers often feel stuck in stasis, not knowing what to do until their payment gets missed. With Payment Assist, we solve the issue for both the borrower and the financial institution. Borrowers get to know their options based on their personalized situation, then make real, informed decisions. Financial institutions help their members, and protect their bottom line. 

**Who the user is:** your average every day borrower banking at a retail bank or credit union.


---

## 2. APIs integrated and how they serve the product

**Groq API (LLM) — narrative generation.**
- Model: `openai/gpt-oss-20b`, hosted by Groq (OpenAI-compatible chat-completions endpoint).
- Role: it writes **only the plain-language narrative** for each recommended option — the "what this means and why it's suggested for you" prose. It does **not** decide eligibility or compute any figures.
- How it serves the product: it turns structured, deterministic output into warm, readable guidance for a stressed borrower, while the trustworthy parts (which options, what they cost) stay in code.
- Graceful degradation: if the key is missing or a request fails/times out, each option falls back to a built-in deterministic description. The questionnaire, eligibility results, financial figures, and submission flow all keep working.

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


**Depth over breadth: two loan types, one polished end-to-end flow.**
I scoped to auto and personal loans and built one complete path — questionnaire, eligibility, calculated impact, narrative, submission, confirmation — rather than sketching many loan types shallowly. For a time-boxed demo, a reviewer learns more from one flow that genuinely works than from broad coverage that falls apart on the second click.
*Trade-off:* mortgages, HELOCs, and credit cards are out of scope, even though the engine's shape would extend to them.

**A deterministic engine decides and calculates; the LLM only phrases.**
Which options a borrower qualifies for, and what each one costs (added interest, new payoff date, fees, equity), are computed by pure functions in `src/engine/`. The LLM never touches those numbers — it only writes the plain-language explanation around them. This is the core bet of the product: the parts a borrower has to trust are reproducible and testable, so the same answers always produce the same options and the same figures.
*Trade-off:* the rules live in code and config, so adding or tuning an option is a code change, not a prompt tweak.

**Numbers render deterministically on the card; the narrative sits beside them, never restating them.**
Each option card shows its calculated figures in a fixed impact panel. The narrative is separate prose. I deliberately do not ask the LLM to repeat the numbers, so the summary can never drift from the computed values or contradict them.
*Trade-off:* the figures and the prose are two elements to lay out and visually distinguish (an earlier version made them look like duplicate summaries, which I had to redesign).

**The LLM is an enhancement, not a dependency.**
If the Groq key is missing, or the request fails or times out, every option falls back to a built-in deterministic description, and the questionnaire, results, figures, and submission all keep working. The narrative makes the app warmer; it is never load-bearing.
*Trade-off:* a borrower on a degraded path gets generic copy instead of personalized phrasing.

**Plain-language, non-judgmental tone throughout.**
Copy is written for someone who is stressed and may feel ashamed about a missed payment — direct, warm, and free of jargon, never implying fault. The narrative prompt also frames the voice as the borrower's own financial institution speaking responsibly (no guarantees, estimates labeled as estimates).
*Trade-off:* warmth costs words, which competes with the goal of letting a stressed user skim.

**Minimal friction: a short linear questionnaire plus progressive disclosure.**
The main flow asks only what's needed to rank options. Questions that only one option requires (e.g. deferral length, prior skip-a-pay usage) are deferred and asked on the option's detail page, only if the borrower pursues it. Cross-field validation happens at the step where the data is entered, not at the end.
*Trade-off:* a borrower who opens many options answers a few extra questions later, instead of all of them up front.

**Client-side only, no backend; submissions persist to `localStorage`.**
All logic runs in the browser, which removes infrastructure and lets the demo be a single static deploy. The submission step is a stubbed integration — confirmed in-app, saved locally — with the code structured so a real core-banking call can slot in behind it.
*Trade-off:* submissions live only in the current browser, and (the known limitation below) the API key ships in the client bundle.

> **Accepted limitation:** because the app is client-side, the `VITE_GROQ_API_KEY` is compiled into the bundle and is publicly visible. Acceptable for a demo; see section 5 for the production fix.

## 5. What I'd change or add with more time

- **Server-side proxy for the Groq key** so it's never exposed in the client bundle.
- **Real digital banking/core-banking integration** behind the stubbed submission step. This would allow simpler input of the loan details (e.g. a user could just click their specific loan) and automate a variety of processes a back-office staffperson typically would have to perform (e.g. a skip-payment)
- **Additional loan types** starting with credit cards so that the most common loan types are covered
- **Test test test and measure results** track the overall usage, actions submitted (e.g. skip a pay vs loan hardship program), CTR, and attempt to measure the quality of recommendations we make for use in further logic iterations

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
