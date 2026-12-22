# issamalzouby.com

Issam Alzouby's personal site. It has two views:

- **Garage Lab** (`/`): a 3D garage built with three.js, with three robots, the projects shelf and a scroll-driven tour.
- **Research Portfolio** (`/research-portfolio`): static pages for research, projects, talks and news.

## Run it

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # also writes the compressed 3D models (see below)
npm start
```

The live site runs `next start` on Railway.

## Where things are

| Path | What it is |
| --- | --- |
| `src/components/Lab/` | the garage: the scene (`scene.ts`), the room (`garage.ts`), the robot tour (`RobotInspector.tsx`) and section scrolling (`sectionLock.ts`) |
| `src/app/(WithLayout)/` | the Next pages outside the garage: contact, the BUD-E v2 and min-E guides, presentations |
| `public/research-portfolio/` | the Research Portfolio, plain HTML and CSS, served by rewrites in `next.config.mjs` |
| `public/models/` | the 3D models |
| `public/models-br/` | Brotli copies of those models, written by `scripts/compress-models.mjs` |
| `public/data/` | projects and presentations data |

## Things to know

- **3D models:** after you add or change a model in `public/models`, run `node scripts/compress-models.mjs`. `npm run build` also runs it. Browsers that accept Brotli get the smaller copy, and the model itself is identical.
- **Old addresses:** `/about`, `/research`, `/portfolio` and the other old pages redirect to the Research Portfolio (see `redirects()` in `next.config.mjs`).
- **Old website:** the site before the garage is saved as a zip in `archive/`, which stays on this computer and is not pushed. Everything is also in the git history before the cleanup commit.
