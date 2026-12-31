import fs from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { DOMParser as LinkedomDOMParser } from 'linkedom';
import { createServer } from 'vite';

// Polyfill browser XML DOMParser & Node constants for reusing exact src/parsers/*.ts
globalThis.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 };
globalThis.DOMParser = class XmlDOMParser {
  parseFromString(str, type) {
    const doc = new LinkedomDOMParser().parseFromString(str, type === 'application/xml' ? 'text/xml' : type);
    // linkedom doesn't implement getElementsByTagNameNS('*', name), so shim it onto doc & elements
    const patchNode = (node) => {
      if (!node || typeof node !== 'object') return;
      if (!node.getElementsByTagNameNS) {
        node.getElementsByTagNameNS = function (_ns, local) {
          return this.getElementsByTagName(local);
        };
      }
    };
    patchNode(doc);
    if (doc.documentElement) {
      const proto = Object.getPrototypeOf(doc.documentElement);
      if (proto && !proto.getElementsByTagNameNS) {
        proto.getElementsByTagNameNS = function (_ns, local) {
          return this.getElementsByTagName(local);
        };
      }
    }
    return doc;
  }
};

const OUT_DIR = path.resolve(process.cwd(), 'public', 'data');

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function writeGzipJson(relPath, data) {
  const fullPath = path.join(OUT_DIR, relPath);
  await ensureDir(path.dirname(fullPath));
  const json = JSON.stringify(data);
  const gz = gzipSync(Buffer.from(json, 'utf-8'), { level: 9 });
  await fs.writeFile(fullPath, gz);
  return gz.byteLength;
}

async function fetchText(url, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const resp = await fetch(url, { headers: { 'User-Agent': 'logos-dabar-sync' } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
      return await resp.text();
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  throw lastErr;
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const item = items[idx++];
      await fn(item);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
}

function compactGreekChapters(versionId, bookId, format, chapters) {
  const c = {};
  for (const [chNum, verses] of Object.entries(chapters)) {
    c[chNum] = verses.map((v) => [
      v.verse,
      v.tokens.map((t) => {
        const tuple = [t.surface, t.normalized, t.lemma, t.morphCode ?? ''];
        if (t.strongs) tuple.push(t.strongs);
        return tuple;
      }),
    ]);
  }
  return { v: versionId, b: bookId, f: format, c };
}

function compactPlainChapters(versionId, bookId, format, chapters) {
  const c = {};
  for (const [chNum, verses] of Object.entries(chapters)) {
    c[chNum] = verses.map((v) => [v.verse, v.text]);
  }
  return { v: versionId, b: bookId, f: format, c };
}

// Direct compact OSHB parser that keeps raw surface with `/` + raw lemma/morph attrs + Qere/Ketiv apparatus
function parseCompactOshb(bookId, rawXml) {
  const doc = new DOMParser().parseFromString(rawXml.replace(/^\uFEFF/, '').trimStart(), 'application/xml');
  const c = {};
  const apparatus = [];
  const verseEls = doc.getElementsByTagName('verse');

  for (let vi = 0; vi < verseEls.length; vi++) {
    const vEl = verseEls[vi];
    const osisID = vEl.getAttribute('osisID');
    if (!osisID) continue;
    const parts = osisID.split('.');
    if (parts.length < 3) continue;
    const chapter = parseInt(parts[1], 10);
    const verse = parseInt(parts[2], 10);
    if (Number.isNaN(chapter) || Number.isNaN(verse)) continue;

    const tokens = [];
    const children = Array.from(vEl.childNodes);
    for (const node of children) {
      if (node.nodeType !== 1) continue;
      const tag = node.localName || node.tagName;
      if (tag !== 'w') continue;

      const rawSurface = (node.textContent ?? '').trim();
      if (!rawSurface) continue;
      const lemmaAttr = node.getAttribute('lemma') ?? '';
      const morphAttr = node.getAttribute('morph') ?? '';
      const wordType = node.getAttribute('type') ?? '';
      const cleanSurface = rawSurface.replace(/\//g, '');

      const flags = {};
      if (wordType === 'x-ketiv') flags.k = 1;

      let sibling = node.nextElementSibling;
      while (sibling && (sibling.localName || sibling.tagName) !== 'w') {
        const sTag = sibling.localName || sibling.tagName;
        if (sTag === 'seg' && sibling.getAttribute('type') === 'x-maqqef') {
          flags.j = '־';
        } else if (sTag === 'note' && sibling.getAttribute('type') === 'variant') {
          const rdgs = Array.from(sibling.getElementsByTagName('rdg'));
          const qereRdg = rdgs.find((r) => r.getAttribute('type') === 'x-qere');
          if (qereRdg) {
            const qereWs = Array.from(qereRdg.getElementsByTagName('w'));
            if (qereWs.length > 0) {
              const qereSurface = qereWs
                .map((w) => (w.textContent ?? '').replace(/\//g, '').trim())
                .filter(Boolean)
                .join(' ');
              const qereMorphCode = qereWs[0].getAttribute('morph') ?? undefined;
              flags.q = qereSurface;
              if (qereMorphCode) flags.qm = qereMorphCode;
              apparatus.push({
                source: 'masoretic-qk',
                sourceLabel: 'Masoretic Qere / Ketiv',
                bookId,
                chapter,
                verse,
                reading: cleanSurface,
                readingWitnesses: ['Ketiv'],
                variants: [{ text: qereSurface, witnesses: ['Qere'] }],
                rawNote: `Ketiv (written): ${cleanSurface} ] Qere (read): ${qereSurface}`,
                explanation: `The consonantal Leningrad Codex writes ${cleanSurface} (Ketiv), while the Masoretic marginal note directs reading ${qereSurface} (Qere).`,
              });
            }
          }
        }
        sibling = sibling.nextElementSibling;
      }

      const tuple = [rawSurface, lemmaAttr, morphAttr];
      if (Object.keys(flags).length > 0) tuple.push(flags);
      tokens.push(tuple);
    }

    if (!c[chapter]) c[chapter] = [];
    c[chapter].push([verse, tokens]);
  }

  return { payload: { v: 'OSHB', b: bookId, f: 'oshb', c }, apparatus };
}

function parseCsvSimple(raw) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"' && raw[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch !== '\r') {
        field += ch;
      }
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function main() {
  const server = await createServer({
    server: { middlewareMode: true, watch: null },
    appType: 'custom',
    logLevel: 'error',
  });

  try {
    const { BOOKS, NT_BOOKS, OT_BOOKS, findBook } = await server.ssrLoadModule('/src/data/books.ts');
    const texts = await server.ssrLoadModule('/src/parsers/texts.ts');
    const lexicons = await server.ssrLoadModule('/src/parsers/lexicons.ts');
    const apparatusMod = await server.ssrLoadModule('/src/parsers/apparatus.ts');

    await fs.rm(OUT_DIR, { recursive: true, force: true });
    await ensureDir(OUT_DIR);

    const manifest = {
      generatedAt: new Date().toISOString(),
      texts: {},
      lexicons: {},
      apparatus: {},
      totalBytes: 0,
    };

    const recordSize = (group, id, bytes) => {
      manifest[group][id] = (manifest[group][id] ?? 0) + bytes;
      manifest.totalBytes += bytes;
    };

    // 1. SBLGNT (27 NT books)
    console.log('Syncing SBLGNT (27 NT books)...');
    await runPool(NT_BOOKS, 6, async (b) => {
      const raw = await fetchText(`https://raw.githubusercontent.com/morphgnt/sblgnt/master/${b.morphgntFile}`);
      const chapters = texts.parseMorphGntBook(b.id, raw);
      const compact = compactGreekChapters('SBLGNT', b.id, 'morphgnt', chapters);
      const sz = await writeGzipJson(`texts/SBLGNT/${b.id}.json.gz`, compact);
      recordSize('texts', 'SBLGNT', sz);
    });
    console.log(`  SBLGNT: ${(manifest.texts.SBLGNT / 1024).toFixed(0)} KB gz`);

    // 2. Tischendorf 8th Parsed (27 NT books)
    console.log('Syncing Tischendorf 8th (27 NT books)...');
    await runPool(NT_BOOKS, 6, async (b) => {
      const raw = await fetchText(`https://raw.githubusercontent.com/morphgnt/tischendorf/master/text/parsed/${b.tischendorfFile}`);
      const chapters = texts.parseTischendorfBook(b.id, raw);
      const compact = compactGreekChapters('TISCH', b.id, 'tischendorf', chapters);
      const sz = await writeGzipJson(`texts/TISCH/${b.id}.json.gz`, compact);
      recordSize('texts', 'TISCH', sz);
    });
    console.log(`  TISCH: ${(manifest.texts.TISCH / 1024).toFixed(0)} KB gz`);

    // 3. CNTR Statistical Restoration GNT (single SR.tsv -> 27 per-book files!)
    console.log('Syncing CNTR SRGNT (27 NT books)...');
    {
      const raw = await fetchText('https://raw.githubusercontent.com/Center-for-New-Testament-Restoration/SR/main/SR.tsv');
      const allBooks = texts.parseSrgntAll(raw);
      for (const [bookId, chapters] of allBooks.entries()) {
        const compact = compactGreekChapters('SRGNT', bookId, 'srgnt', chapters);
        const sz = await writeGzipJson(`texts/SRGNT/${bookId}.json.gz`, compact);
        recordSize('texts', 'SRGNT', sz);
      }
    }
    console.log(`  SRGNT: ${(manifest.texts.SRGNT / 1024).toFixed(0)} KB gz`);

    // 4. Byzantine Majority Text RP2018 (27 NT books + inline NA28 apparatus)
    console.log('Syncing Byzantine RP2018 + NA28 variants (27 NT books)...');
    await runPool(NT_BOOKS, 6, async (b) => {
      const raw = await fetchText(`https://raw.githubusercontent.com/byztxt/byzantine-majority-text/master/editions/rp2018/csv/accented/with-variants/${b.byzantineFile}`);
      const { chapters, apparatus } = texts.parseByzantineBook(b.id, raw);
      const compact = compactPlainChapters('BYZ', b.id, 'byzantine', chapters);
      const sz = await writeGzipJson(`texts/BYZ/${b.id}.json.gz`, compact);
      recordSize('texts', 'BYZ', sz);
      const appSz = await writeGzipJson(`apparatus/byz-na28/${b.id}.json.gz`, apparatus);
      recordSize('apparatus', 'byz-na28', appSz);
    });
    console.log(`  BYZ: ${(manifest.texts.BYZ / 1024).toFixed(0)} KB gz | byz-na28 app: ${(manifest.apparatus['byz-na28'] / 1024).toFixed(0)} KB gz`);

    // 5. OSHB / WLC Hebrew OT (39 OT books + Masoretic Qere/Ketiv apparatus)
    console.log('Syncing OSHB / WLC Hebrew OT + Masoretic Qere/Ketiv (39 OT books)...');
    await runPool(OT_BOOKS, 6, async (b) => {
      const raw = await fetchText(`https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/${b.morphhbFile}`);
      const { payload, apparatus } = parseCompactOshb(b.id, raw);
      const sz = await writeGzipJson(`texts/OSHB/${b.id}.json.gz`, payload);
      recordSize('texts', 'OSHB', sz);
      const appSz = await writeGzipJson(`apparatus/masoretic-qk/${b.id}.json.gz`, apparatus);
      recordSize('apparatus', 'masoretic-qk', appSz);
    });
    console.log(`  OSHB: ${(manifest.texts.OSHB / 1024).toFixed(0)} KB gz | masoretic-qk app: ${(manifest.apparatus['masoretic-qk'] / 1024).toFixed(0)} KB gz`);

    // 6. SBLGNT Critical Apparatus XML (27 NT books)
    console.log('Syncing SBLGNT Critical Apparatus (27 NT books)...');
    await runPool(NT_BOOKS, 6, async (b) => {
      const raw = await fetchText(`https://raw.githubusercontent.com/Faithlife/SBLGNT/master/data/sblgntapp/xml/${b.sblgntAppFile}`);
      const notes = apparatusMod.parseSblgntApparatusXml(b.id, raw);
      const sz = await writeGzipJson(`apparatus/sblgnt/${b.id}.json.gz`, notes);
      recordSize('apparatus', 'sblgnt', sz);
    });
    console.log(`  sblgnt apparatus: ${(manifest.apparatus.sblgnt / 1024).toFixed(0)} KB gz`);

    // 7. BSB English Bible (default reference English translation, all 66 books from scrollmapper BSB.csv!)
    console.log('Syncing BSB English Bible (66 books)...');
    {
      const raw = await fetchText('https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/csv/BSB.csv');
      const rows = parseCsvSimple(raw);
      const byBook = new Map();
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (r.length < 4) continue;
        const bname = r[0].trim();
        const ch = parseInt(r[1].trim(), 10);
        const vs = parseInt(r[2].trim(), 10);
        const txt = r[3].trim();
        if (!txt || Number.isNaN(ch) || Number.isNaN(vs)) continue;
        const book = findBook(bname);
        if (!book) continue;
        let chMap = byBook.get(book.id);
        if (!chMap) {
          chMap = {};
          byBook.set(book.id, chMap);
        }
        if (!chMap[ch]) chMap[ch] = [];
        chMap[ch].push([vs, txt]);
      }
      for (const b of BOOKS) {
        const c = byBook.get(b.id);
        if (!c) continue;
        const sz = await writeGzipJson(`texts/BSB/${b.id}.json.gz`, { v: 'BSB', b: b.id, f: 'plain', c });
        recordSize('texts', 'BSB', sz);
      }
    }
    console.log(`  BSB (66 books): ${(manifest.texts.BSB / 1024).toFixed(0)} KB gz`);

    // 8. All 7 Open-Source Lexicons!
    console.log('Syncing all 7 Greek & Hebrew Lexicons...');
    const lexTasks = [
      {
        id: 'dodson',
        run: async () => lexicons.parseDodsonCsv(
          await fetchText('https://raw.githubusercontent.com/biblicalhumanities/Dodson-Greek-Lexicon/master/dodson.csv')
        ),
      },
      {
        id: 'strongs-grk',
        run: async () => lexicons.parseStrongsJs(
          await fetchText('https://raw.githubusercontent.com/openscriptures/strongs/master/greek/strongs-greek-dictionary.js'),
          'greek'
        ),
      },
      {
        id: 'strongs-heb',
        run: async () => lexicons.parseStrongsJs(
          await fetchText('https://raw.githubusercontent.com/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js'),
          'hebrew'
        ),
      },
      {
        id: 'tbesg',
        run: async () => lexicons.parseStepBibleTsv(
          await fetchText(
            'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons/' +
              encodeURIComponent('TBESG - Translators Brief lexicon of Extended Strongs for Greek - STEPBible.org CC BY.txt')
          ),
          'greek'
        ),
      },
      {
        id: 'tbesh',
        run: async () => lexicons.parseStepBibleTsv(
          await fetchText(
            'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons/' +
              encodeURIComponent('TBESH - Translators Brief lexicon of Extended Strongs for Hebrew - STEPBible.org CC BY.txt')
          ),
          'hebrew'
        ),
      },
      {
        id: 'abbott-smith',
        run: async () => lexicons.parseAbbottSmithXml(
          await fetchText('https://raw.githubusercontent.com/translatable-exegetical-tools/Abbott-Smith/master/abbott-smith.tei.xml')
        ),
      },
      {
        id: 'bdb',
        run: async () => {
          const [idxXml, bdbXml] = await Promise.all([
            fetchText('https://raw.githubusercontent.com/openscriptures/HebrewLexicon/master/LexicalIndex.xml'),
            fetchText('https://raw.githubusercontent.com/openscriptures/HebrewLexicon/master/BrownDriverBriggs.xml'),
          ]);
          return lexicons.parseBdbXml(idxXml, bdbXml);
        },
      },
    ];

    for (const task of lexTasks) {
      const entries = await task.run();
      const sz = await writeGzipJson(`lexicons/${task.id}.json.gz`, entries);
      recordSize('lexicons', task.id, sz);
      console.log(`  Lexicon ${task.id}: ${entries.length} entries (${(sz / 1024).toFixed(0)} KB gz)`);
    }

    await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(`\nDONE! Total self-hosted dataset size: ${(manifest.totalBytes / (1024 * 1024)).toFixed(2)} MB`);
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
