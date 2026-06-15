# AI Photo Studio

Sibling project to [community-game-platform-prototype](../community-game-platform-prototype).  
AI image generation + a lightweight Photoshop-style editor, with export into the game builder Uploads flow planned.

## Local dev

```bash
npm install
cp .env.example .env.local
# Add your OPENAI_API_KEY to .env.local
npm run dev
```

Open **http://localhost:3001** (port 3001 keeps the game builder free on 3000).

## AI image generation

1. Add `OPENAI_API_KEY` to `.env.local` (see `.env.example`)
2. Open the **AI** pane, enter a prompt, and click **Generate**
3. The image appears in the Images sidebar and opens in the **Image** pane

Generated images use OpenAI `gpt-image-1` at 1024×1024, then downscale to your chosen size (16–1024 px, default **1024×1024**).

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Dev server on :3001 |
| `npm run build` | Production build |
| `npm run start` | Run production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |

## Stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS 4
- OpenAI Images API (`gpt-image-1`)
