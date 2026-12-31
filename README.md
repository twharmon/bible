# Logos & Dabar — Original-Language Bible PWA

An offline-capable Progressive Web App for reading and studying the **Greek New Testament** and **Hebrew Old Testament** with lazy-downloaded tagged morphology, multiple lexicons, instant grammatical search, parallel versions, commentaries, and open-source textual apparatus.

## Features

- **Self-Hosted Lazy Downloads & Offline IndexedDB Caching**: Pre-compiled, compact gzipped JSON datasets live in `public/data/` (~13 MB total) and are fetched lazily on demand (never eagerly precached by the Service Worker), then cached permanently in IndexedDB for offline reading.
- **Book → Chapter Navigation**: Fast Testament → Book → Chapter picker (`G` for quick jump like `Luke 2`, `Gen 1:1`, `Ps 23`). Crossing testaments automatically switches between Greek NT and Hebrew OT.
- **Multiple Versions**:
  - **Self-Hosted Greek NT (tagged morphology)**: SBLGNT (`morphgnt/sblgnt`), Tischendorf 8th Parsed, CNTR Statistical Restoration GNT (`SRGNT`), Byzantine Majority Text RP2018
  - **Self-Hosted Hebrew OT (tagged morphology)**: Westminster Leningrad Codex / Open Scriptures Hebrew Bible (`OSHB`) with full OSHM morphology & Masoretic Qere/Ketiv notes
  - **English Translations**: Self-hosted Berean Standard Bible (`BSB`), plus lazy per-chapter LEB, NET, WEB, KJV, ASV, YLT, LSV, JPS, and MSB via Free Use Bible API (`bible.helloao.org`), with optional side-by-side **Parallel View**
- **Per-Language Settings** (Greek, Hebrew, English):
  - Independent word **Hover** and **Click** actions (`Show Info` by default, or `Do Nothing`)
  - Configurable **Whole-Verse Reference Translation** inside the Word Info panel below parsing
  - Select & prioritize which downloaded lexicons appear in the Info panel
  - Typography controls + Hebrew Niqqud (vowels), Te’amim (cantillation), and prefix-tinting toggles
- **7 Self-Hosted Open-Source Lexicons**:
  - **Greek**: Dodson (255 KB), Strong’s Greek (440 KB), STEPBible TBESG (1.5 MB), Abbott-Smith (975 KB)
  - **Hebrew**: STEPBible TBESH (700 KB), Strong’s Hebrew (605 KB), Brown-Driver-Briggs BDB (740 KB)
- **Instant Morphology, Lexical, Exact-Form & Text Search** (`/` or `⌘K`):
  - Natural-language parsing (`first person singular aorist active indicative`, `qal wayyiqtol 3ms`, `hiphil imperfect`), raw codes (`V-AAI-3S`, `HVqw3ms`), lemmas (`lemma:ἀγαπάω`, `G25`, `H430`), exact inflected forms, English glosses, and an interactive **Morphology Pill Builder**.
- **Automatic Light/Dark Mode + 7 Color Themes**: Auto (system), Light, or Dark across *Parchment & Ink*, *Oxford Ivory*, *Alexandria Sage*, *Sepia Codex*, *Nordic Frost*, *Catppuccin*, and *High Contrast*.
- **Open-Source Textual Apparatus & Commentaries**:
  - **Self-Hosted Apparatus**: SBLGNT Critical Apparatus (CC BY 4.0), Masoretic Qere/Ketiv (`OSHB`), Byzantine RP2018 vs NA28, plus Tischendorf’s Disputed/Spurious Passages
  - **Commentaries** (lazy per-chapter via `bible.helloao.org`): Tyndale Open Study Notes, Keil & Delitzsch, Jamieson-Fausset-Brown, Matthew Henry, Barnes’ NT, Calvin, Clarke, Gill, Catena Aurea, and Treasury of Scripture Knowledge

## Development & Data Sync

```bash
npm install
npm run dev        # Start local dev server
npm run build      # Type-check and build production PWA into dist/
npm run preview    # Preview built PWA with Service Worker
npm run sync-data  # Re-fetch & re-compile public/data/*.json.gz from upstream sources
```

## GitHub Pages Deployment

The included workflow ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) automatically builds and deploys `dist/` (including self-hosted `data/*.json.gz`) to GitHub Pages on every push to `master`.
