# Free Twin

Paste the link of a paid AI tool. Free Twin reads its **public** product page, works out
**what** the tool does (text-to-video, voice cloning, background removal, upscaling, lip sync…)
and maps each capability to **open-source models you can run yourself**: with license,
commercial-use flag, Apple Silicon / NVIDIA notes, an honest quality note and a ready setup command.

> **The line we hold.** Free Twin describes functions. It never copies the paid site's UI,
> branding, prompts, assets or code, never scrapes behind logins, never bypasses paywalls or
> rate limits, and never calls the paid service's API.

It is a map, not a clone. The paid tools run their own models on their own GPUs; nobody can
"copy" that. What you *can* do is run an open model that does the same kind of job on your
own machine. Free Twin tells you which ones exist and what they cost you in hardware and license terms.

## Quick start

Requires Node.js 22.18+ (runs TypeScript directly, zero runtime dependencies).

```bash
git clone <this repo> free-twin && cd free-twin
npm install          # dev tools only: typescript, vitest
node src/cli.ts https://example-ai-tool.com/
```

Or build and link the `free-twin` command:

```bash
npm run build && npm link
free-twin https://example-ai-tool.com/ --commercial
```

### Options

| Flag | What it does |
| --- | --- |
| `--file <path>` | Analyze a saved HTML or text file, no network |
| `--json` | Machine-readable output |
| `--commercial` | Hide models whose license forbids commercial use |
| `--catalog <dir>` | Use your own catalog directory |
| `--timeout <ms>` / `--max-kb <kb>` | Fetch timeout (default 15 s) and size cap (default 2 MB) |

### Example output (shortened)

```
Free Twin: Clipforge | AI Video Generator
Source: test/fixtures/video-studio.html

1. Text to video  [high confidence, score 26]
   Why: "text to video" (headline), "turn text into video" (headline), …
   - LTX-2 (LTX-2.3 weights; LTX-2.5 also published) (Lightricks)
     License: LTX-2 Community License Agreement, commercial use: conditional (… under $10M annual revenue …)
     Mac: Runs natively via the MLX port ltx-2-mlx … ~4.5 min for a 4 s 576x1024 clip, ~7 GB peak RAM
     Setup:
       $ git clone https://github.com/dgrauet/ltx-2-mlx.git
       …
```

## Web version

`web/` is a static, client-side page (GitHub Pages ready) that uses the **same matcher code and
the same catalog**. Browsers cannot read other websites (CORS), so on the web you paste the
product page text or describe the tool; for URLs use the CLI. Pasted text never leaves the
browser and is never rendered as HTML.

```bash
npm run build:web               # copies dist/ modules + catalog into web/
python3 -m http.server -d web   # open http://localhost:8000
```

`.github/workflows/pages.yml` runs the tests and deploys `web/` to GitHub Pages
(Settings → Pages → Source: GitHub Actions).

### Build your free studio

Pick your machine once (Mac with 8 to 32+ GB, NVIDIA with 8 to 24+ GB VRAM, or CPU only).
Every model card then shows **runs / maybe / won't run** for that machine, with the reason.
Press **+ Studio** on the models you want and the studio section gives you:

- a count of what runs on your machine and how many picks are non-commercial,
- one `setup.sh` with every install command, the license line and the source link per model,
- a share link: the studio lives in the URL hash (`#studio=text-to-video:ltx-2,...`), so the
  link rebuilds the exact same studio for someone else. Unknown or tampered ids are dropped.

"Runs" comes from what the sources document (`macSupport`, `macMinMemoryGb`, `minVramGb`,
`cpuOnly` in the catalog), not from a benchmark of your machine. When the sources are silent
the answer is "maybe".

## How it works

1. **Fetch** (`src/fetch/`): only public `http(s)` URLs; localhost, private IP ranges and URLs with
   credentials are refused. `robots.txt` is read first and respected (if it cannot be read because
   of a server or network error, the page is not fetched). One plain `GET`, no cookies, no login,
   manual redirects (max 3, each hop re-checked), timeout, size cap, HTML only. 401/403 = stop.
2. **Extract** (`src/extract/`): title, meta description, H1–H3 and visible text. Scripts, styles,
   comments and hidden templates are dropped. Page text is treated as untrusted data and
   control/ANSI characters are stripped before anything is printed.
3. **Match** (`src/match/`): deterministic keyword rules from the catalog. Strong phrase = 3 points,
   weak hint = 1 point, doubled when it appears in the title, description or headings. A capability
   needs 3 points to show up; 6+ is "high confidence".
4. **Optional LLM step** (`src/llm/`): an interface (`LlmClient`) for adding an LLM classifier on top
   of the rules. **Off by default.** Free Twin ships no client and reads no API keys. If you plug one
   in, the page is fenced as untrusted data and only known capability ids are accepted from the reply.

## The catalog

`catalog/<capability>.json`, 11 capabilities, 2–4 models each, schema in
[`catalog/SCHEMA.md`](catalog/SCHEMA.md). Every model entry links the model card or repo it was
checked against, with the date. Licenses are taken from the rights holder's page:

- `commercialUse: "yes"`: plain permissive (Apache-2.0, MIT, BSD, CC-BY).
- `"conditional"`: revenue caps, MAU caps, territory exclusions (e.g. HunyuanVideo excludes the EU, UK
  and South Korea), copyleft or gated terms. Read the note.
- `"no"`: non-commercial or research-only weights (e.g. FLUX.1 [dev], XTTS-v2, RMBG-2.0, Wav2Lip).

Code license and weights license often differ; the weights license is what counts.

## Honest limits

- Keyword rules miss tools that describe themselves vaguely ("unleash your creativity") and can
  fire on navigation menus that list sibling products. The "Why" line shows the evidence so you can judge.
- Heavily JavaScript-rendered pages may expose little text to a plain GET. Use `--file` with
  text you copied from the page yourself.
- The open models are not always as good as the paid tool, and many need a strong GPU. The
  quality and hardware notes try to say so plainly.
- Licenses change. Check the linked page before you ship anything. This is not legal advice.
- The public-host check does not resolve DNS, so it cannot stop DNS rebinding.

## Development

```bash
npm test               # 100+ tests
npm run test:coverage  # thresholds: 80% lines/branches/functions
npm run typecheck
```

Fixtures in `test/fixtures/` are hand-written pages shaped like product pages, not copies of real sites.

## License

MIT for this code. The catalog points to third-party models; each has its own license.
