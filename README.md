# AI Photo Studio

Sibling project to [community-game-platform-prototype](../community-game-platform-prototype).  
Planned: AI image generation + a lightweight Photoshop-style editor, with export into the game builder Uploads flow.

## Local dev

```bash
npm install
npm run dev
```

Open **http://localhost:3001** (port 3001 keeps the game builder free on 3000).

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
