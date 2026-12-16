# Payment Assist (app)

This directory contains the Payment Assist web app. **The main project README — the write-up, product decisions, and deployment steps — lives one level up at [`../README.md`](../README.md).**

## Quick start

```bash
npm install
cp .env.example .env     # then add your Groq key
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run test` | Run tests once with Vitest |
| `npm run build` | Type-check and build to `dist/` |
| `npm run lint` | Run oxlint |

## Deploying

This is a static Vite SPA. On Vercel, set the project **Root Directory** to `payment-assist-app`, add a `VITE_GROQ_API_KEY` environment variable, and deploy. `vercel.json` handles SPA deep-link routing. Full steps are in the root README.
