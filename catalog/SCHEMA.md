# Catalog schema

One file per capability: `catalog/<capability-id>.json`.

```jsonc
{
  "id": "text-to-video",              // kebab-case, equals the file name
  "name": "Text to video",
  "description": "One sentence: what the capability does.",
  "signals": {                        // used by the deterministic matcher (lowercase phrases)
    "strong": ["text-to-video", "text to video"],   // each hit = 3 points
    "weak": ["video generator"]                       // each hit = 1 point
  },
  "models": [
    {
      "id": "ltx-video",
      "name": "LTX-Video (LTX-2)",
      "org": "Lightricks",
      "sourceUrl": "https://huggingface.co/...",     // model card or repo actually read
      "repoUrl": "https://github.com/...",          // code repo (may equal sourceUrl)
      "license": {
        "name": "Apache-2.0",                        // as written on the page
        "url": "https://...",                       // link to the license text
        "commercialUse": "yes",                      // "yes" | "no" | "conditional"
        "note": "Short plain-English caveat, e.g. revenue cap, non-commercial weights."
      },
      "hardware": {
        "appleSilicon": "Runs via MLX port, 16 GB unified memory with --low-ram.",
        "nvidia": "~12 GB VRAM for 768x512",
        "minVramGb": 12,                             // number or null if unknown
        "cpuOnly": false,                            // true if usable without a GPU
        "macSupport": "native",                      // native | cpu | untested | no, derived from appleSilicon
        "macMinMemoryGb": 16                         // minimum Mac memory the sources name, or null
      },
      "quality": "One or two honest sentences vs. paid tools.",
      "setup": {
        "via": "pip",                                // pip | git | ollama | brew | comfyui | other
        "commands": ["git clone ...", "pip install ..."]
      },
      "verified": "2026-12-10"                       // date the source page was read
    }
  ]
}
```

Rules: every model entry must come from a page that was actually read; license as stated
by the rights holder; `commercialUse: "no"` for any non-commercial / research-only weights.
