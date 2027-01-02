# AGENTS.md

Guidance and instructions for AI agents and automated contributors working on **tensearch**.

---

## 1. Project Overview

**tensearch** is a fast, lightweight search engine and aggregator for Nintendo Switch games, TitleIDs, updates, DLCs, and download host sources.

* **Repository:** `huulme/tensearch-web`
* **Live Site:** https://tensear.ch
* **Backend API:** `https://api.tensear.ch`

---

## 2. Tech Stack & Dependencies

* **Framework:** Preact (v10) with TypeScript and JSX (`.tsx`).
* **Routing:** `preact-iso` (`LocationProvider`, `Router`, `Route`, `useRoute`, `useLocation`).
* **Styling:** Tailwind CSS v4 (`tailwindcss` and `@tailwindcss/vite`).
* **Build System:** Vite v7.
* **Package Manager & Development Runtime:** Bun (version pinned in `package.json`).

---

## 3. Common Development Commands

* `bun install --frozen-lockfile`: Install dependencies from `bun.lock`.
* `bun run dev`: Launch Vite local development server.
* `bun run dev:host`: Launch Vite development server accessible across local network.
* `bun run build`: Compile and bundle production assets to `dist/`.
* `bun run preview`: Serve the production build locally for verification.
* `bun test`: Run the test suite.
* `bun run check`: Check TypeScript types.
* `bun run lint`: Run Oxlint.

Run `bun run check`, `bun run lint` and `bun test` after making changes. Verify UI changes on the dev server with Browse MCP. Do not use a production build for testing.

The web build and dev server read `US.en.json` directly from `blawar/titledb`. Set `TITLEDB_RAW_BASE` to override the download directory, `TITLEDB_FILE` to use a local dump, or `CATALOG_OFFLINE=1` to read `.catalog/US.en.json`. Preview serves the existing build without downloading data. `VITE_API_ORIGIN=http://127.0.0.1:8787` points source lookups at a local Worker. The build orders prerendered game pages by Plausible’s public all-time `/game/` page stats (`PLAUSIBLE_API_ORIGIN` and `PLAUSIBLE_SITE_ID` override the defaults; an optional `PLAUSIBLE_API_KEY` switches to the documented Stats API). If the stats can’t be read the order is alphabetical.

`scripts/catalog.ts` builds the game pages, single A–Z directory at `/games/`, search index and sitemap routes from the same set of base games. Exclude updates, DLC, demos and Switch 2 games. Keep every other eligible title ID, including records with sparse metadata. Cloudflare Pages allows 20,000 files per deployment: the build prerenders at most 19,950 game pages (most-visited via Plausible first, then alphabetical) and writes the remaining games’ details to `/catalog-fallback.json`. `public/_worker.js` renders those games on demand from the `/lookup/` shell with the same metadata as `src/seo.ts`. The build fails if `dist/` exceeds 20,000 files.

The directory includes all game links in the initial HTML. The production build checks that this file stays under 2 MB uncompressed. The browser reuses the rendered directory when navigating back from search.

---

## 4. Architecture & Directory Layout

```
tensearch/
├── public/               # Static assets copied verbatim to dist root
│   ├── favicon.svg
│   └── llms.txt          # External LLM / web crawler summary (served at /llms.txt)
├── src/
│   ├── components/       # Reusable UI components
│   │   ├── Donate.tsx    # Ko-fi donation modal
│   │   ├── Footer.tsx    # App footer with repo links
│   │   ├── Header.tsx    # Sticky navigation bar and global action buttons
│   │   ├── Icons.tsx     # Inline SVG icon components and logo mark
│   │   ├── Modal.tsx     # Shared accessible modal (Escape / backdrop to close)
│   │   ├── SearchBar.tsx # Search input (compact header + large hero variants)
│   │   ├── Settings.tsx  # User settings dialog (theme selection)
│   │   └── ui.tsx        # Shared button classes and Status block
│   ├── pages/            # Routable page views
│   │   ├── _404.tsx      # Fallback not found page
│   │   ├── Catalog.tsx   # A–Z directory with static game links
│   │   ├── Game.tsx      # Detailed title view: base, updates & DLC links
│   │   ├── Home.tsx      # Landing page with popular search suggestions
│   │   └── Search.tsx    # Grid of matching game results
│   ├── catalog.ts        # Catalog types, paths, wsrv image helper and search
│   ├── global.css        # Tailwind v4 import, custom @theme static colors, animations, base layer
│   ├── theme.ts          # Light/dark/system theme preference (localStorage + data-theme)
│   └── index.tsx         # App root mounting and Preact-iso router setup
├── index.html            # HTML entry point
├── vite.config.ts        # Vite configuration (Tailwind + Preact plugins)
└── package.json
```

---

## 5. Coding Standards & Conventions

### Preact, Not React
* Always import hooks from `preact/hooks` (e.g. `useState`, `useEffect`), never `react`.
* Use `preact-iso` primitives (`useRoute`, `useLocation`, `<Route path="..." component={...} />`) for navigation.

### Theming & Tailwind CSS v4
The application uses semantic CSS theme variables defined in `src/global.css`:
* `canvas` / `bg-canvas`: Page background
* `surface` / `bg-surface`: Cards, navigation containers, inputs, modals
* `surface-hover`: Hovered state for surfaces
* `line` / `border-line`: Standard border color
* `line-strong` / `border-line-strong`: Hover/focus border color
* `ink` / `text-ink`: Primary text color
* `muted` / `text-muted`: Secondary/dimmed text color
* `accent` / `bg-accent`: Primary interactive accent color
* `accent-text` / `text-accent-text`: Accent color for text/hyperlinks
* `on-accent` / `text-on-accent`: Text placed on top of an accent background
* `overlay` / `bg-overlay`: Modal backdrop color

Always use these semantic classes instead of arbitrary hardcoded hex or default Tailwind colors to maintain consistent light/dark theme adaptation.

### Image Optimization & Proxying
* External game icons and banners must be proxied via `wsrv.nl` with WebP compression:
  * Icon: `https://wsrv.nl?url=${encodeURIComponent(iconUrl)}&output=webp&w=256` (or `512`)
  * Banner: `https://wsrv.nl?url=${encodeURIComponent(bannerUrl)}&output=webp&w=1280`

### Search and source lookup
1. **Game search:** Load the same-origin `/search-index.json` on the first search. Rows are compact `[titleId, name, released, publisher]` tuples (optional fields are `null`); artwork filenames live in `/search-icons.json`, keyed by title ID. Game links and title ID submissions navigate to `/game/{TITLE_ID}/` to load the generated HTML and embedded metadata.
2. **Game download links:**
   * Endpoint: `https://api.tensear.ch/search?titleId={titleId}&title={title}` (use `URLSearchParams`)
   * Returns: `{ titleId, hosts: Record<string, HostSource> }`
   * `HostSource` contains `base`, `update` (with optional `version` and `part` numbers), `dlc`, `notes`, and `error`.

### Clean UI & State Handling
* Ensure query cancellations on route change or unmount (`cancelled = true` inside `useEffect` cleanup).
* Gracefully display loading, empty, and error states when communicating with remote APIs.
