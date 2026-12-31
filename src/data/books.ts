import type { BookMeta } from '../types';

export const BOOKS: BookMeta[] = [
  // Old Testament (1–39)
  { id: 1, testament: 'OT', name: 'Genesis', usfm: 'GEN', shortName: 'Gen', aliases: ['gen', 'ge', 'gn', 'genesis'], chapters: 50, morphhbFile: 'Gen.xml' },
  { id: 2, testament: 'OT', name: 'Exodus', usfm: 'EXO', shortName: 'Exod', aliases: ['exo', 'exod', 'ex', 'exodus'], chapters: 40, morphhbFile: 'Exod.xml' },
  { id: 3, testament: 'OT', name: 'Leviticus', usfm: 'LEV', shortName: 'Lev', aliases: ['lev', 'le', 'lv', 'leviticus'], chapters: 27, morphhbFile: 'Lev.xml' },
  { id: 4, testament: 'OT', name: 'Numbers', usfm: 'NUM', shortName: 'Num', aliases: ['num', 'nu', 'nm', 'nb', 'numbers'], chapters: 36, morphhbFile: 'Num.xml' },
  { id: 5, testament: 'OT', name: 'Deuteronomy', usfm: 'DEU', shortName: 'Deut', aliases: ['deu', 'deut', 'dt', 'deuteronomy'], chapters: 34, morphhbFile: 'Deut.xml' },
  { id: 6, testament: 'OT', name: 'Joshua', usfm: 'JOS', shortName: 'Josh', aliases: ['jos', 'josh', 'joshua'], chapters: 24, morphhbFile: 'Josh.xml' },
  { id: 7, testament: 'OT', name: 'Judges', usfm: 'JDG', shortName: 'Judg', aliases: ['jdg', 'judg', 'jg', 'judges'], chapters: 21, morphhbFile: 'Judg.xml' },
  { id: 8, testament: 'OT', name: 'Ruth', usfm: 'RUT', shortName: 'Ruth', aliases: ['rut', 'ruth', 'ru'], chapters: 4, morphhbFile: 'Ruth.xml' },
  { id: 9, testament: 'OT', name: '1 Samuel', usfm: '1SA', shortName: '1 Sam', aliases: ['1sa', '1sam', '1samuel', 'isamuel'], chapters: 31, morphhbFile: '1Sam.xml' },
  { id: 10, testament: 'OT', name: '2 Samuel', usfm: '2SA', shortName: '2 Sam', aliases: ['2sa', '2sam', '2samuel', 'iisamuel'], chapters: 24, morphhbFile: '2Sam.xml' },
  { id: 11, testament: 'OT', name: '1 Kings', usfm: '1KI', shortName: '1 Kgs', aliases: ['1ki', '1kgs', '1kings', 'ikings'], chapters: 22, morphhbFile: '1Kgs.xml' },
  { id: 12, testament: 'OT', name: '2 Kings', usfm: '2KI', shortName: '2 Kgs', aliases: ['2ki', '2kgs', '2kings', 'iikings'], chapters: 25, morphhbFile: '2Kgs.xml' },
  { id: 13, testament: 'OT', name: '1 Chronicles', usfm: '1CH', shortName: '1 Chr', aliases: ['1ch', '1chr', '1chronicles', 'ichronicles'], chapters: 29, morphhbFile: '1Chr.xml' },
  { id: 14, testament: 'OT', name: '2 Chronicles', usfm: '2CH', shortName: '2 Chr', aliases: ['2ch', '2chr', '2chronicles', 'iichronicles'], chapters: 36, morphhbFile: '2Chr.xml' },
  { id: 15, testament: 'OT', name: 'Ezra', usfm: 'EZR', shortName: 'Ezra', aliases: ['ezr', 'ezra'], chapters: 10, morphhbFile: 'Ezra.xml' },
  { id: 16, testament: 'OT', name: 'Nehemiah', usfm: 'NEH', shortName: 'Neh', aliases: ['neh', 'nehemiah'], chapters: 13, morphhbFile: 'Neh.xml' },
  { id: 17, testament: 'OT', name: 'Esther', usfm: 'EST', shortName: 'Esth', aliases: ['est', 'esth', 'esther'], chapters: 10, morphhbFile: 'Esth.xml' },
  { id: 18, testament: 'OT', name: 'Job', usfm: 'JOB', shortName: 'Job', aliases: ['job', 'jb'], chapters: 42, morphhbFile: 'Job.xml' },
  { id: 19, testament: 'OT', name: 'Psalms', usfm: 'PSA', shortName: 'Ps', aliases: ['psa', 'ps', 'psalm', 'psalms'], chapters: 150, morphhbFile: 'Ps.xml' },
  { id: 20, testament: 'OT', name: 'Proverbs', usfm: 'PRO', shortName: 'Prov', aliases: ['pro', 'prov', 'pr', 'proverbs'], chapters: 31, morphhbFile: 'Prov.xml' },
  { id: 21, testament: 'OT', name: 'Ecclesiastes', usfm: 'ECC', shortName: 'Eccl', aliases: ['ecc', 'eccl', 'qoh', 'ecclesiastes'], chapters: 12, morphhbFile: 'Eccl.xml' },
  { id: 22, testament: 'OT', name: 'Song of Solomon', usfm: 'SNG', shortName: 'Song', aliases: ['sng', 'song', 'sos', 'cant', 'songofsolomon', 'songofsongs'], chapters: 8, morphhbFile: 'Song.xml' },
  { id: 23, testament: 'OT', name: 'Isaiah', usfm: 'ISA', shortName: 'Isa', aliases: ['isa', 'is', 'isaiah'], chapters: 66, morphhbFile: 'Isa.xml' },
  { id: 24, testament: 'OT', name: 'Jeremiah', usfm: 'JER', shortName: 'Jer', aliases: ['jer', 'je', 'jeremiah'], chapters: 52, morphhbFile: 'Jer.xml' },
  { id: 25, testament: 'OT', name: 'Lamentations', usfm: 'LAM', shortName: 'Lam', aliases: ['lam', 'la', 'lamentations'], chapters: 5, morphhbFile: 'Lam.xml' },
  { id: 26, testament: 'OT', name: 'Ezekiel', usfm: 'EZK', shortName: 'Ezek', aliases: ['ezk', 'ezek', 'eze', 'ezekiel'], chapters: 48, morphhbFile: 'Ezek.xml' },
  { id: 27, testament: 'OT', name: 'Daniel', usfm: 'DAN', shortName: 'Dan', aliases: ['dan', 'da', 'dn', 'daniel'], chapters: 12, morphhbFile: 'Dan.xml' },
  { id: 28, testament: 'OT', name: 'Hosea', usfm: 'HOS', shortName: 'Hos', aliases: ['hos', 'ho', 'hosea'], chapters: 14, morphhbFile: 'Hos.xml' },
  { id: 29, testament: 'OT', name: 'Joel', usfm: 'JOL', shortName: 'Joel', aliases: ['jol', 'joel', 'jl'], chapters: 3, morphhbFile: 'Joel.xml' },
  { id: 30, testament: 'OT', name: 'Amos', usfm: 'AMO', shortName: 'Amos', aliases: ['amo', 'amos', 'am'], chapters: 9, morphhbFile: 'Amos.xml' },
  { id: 31, testament: 'OT', name: 'Obadiah', usfm: 'OBA', shortName: 'Obad', aliases: ['oba', 'obad', 'ob', 'obadiah'], chapters: 1, morphhbFile: 'Obad.xml' },
  { id: 32, testament: 'OT', name: 'Jonah', usfm: 'JON', shortName: 'Jonah', aliases: ['jon', 'jonah', 'jnh'], chapters: 4, morphhbFile: 'Jonah.xml' },
  { id: 33, testament: 'OT', name: 'Micah', usfm: 'MIC', shortName: 'Mic', aliases: ['mic', 'mi', 'micah'], chapters: 7, morphhbFile: 'Mic.xml' },
  { id: 34, testament: 'OT', name: 'Nahum', usfm: 'NAM', shortName: 'Nah', aliases: ['nam', 'nah', 'na', 'nahum'], chapters: 3, morphhbFile: 'Nah.xml' },
  { id: 35, testament: 'OT', name: 'Habakkuk', usfm: 'HAB', shortName: 'Hab', aliases: ['hab', 'hb', 'habakkuk'], chapters: 3, morphhbFile: 'Hab.xml' },
  { id: 36, testament: 'OT', name: 'Zephaniah', usfm: 'ZEP', shortName: 'Zeph', aliases: ['zep', 'zeph', 'zp', 'zephaniah'], chapters: 3, morphhbFile: 'Zeph.xml' },
  { id: 37, testament: 'OT', name: 'Haggai', usfm: 'HAG', shortName: 'Hag', aliases: ['hag', 'hg', 'haggai'], chapters: 2, morphhbFile: 'Hag.xml' },
  { id: 38, testament: 'OT', name: 'Zechariah', usfm: 'ZEC', shortName: 'Zech', aliases: ['zec', 'zech', 'zc', 'zechariah'], chapters: 14, morphhbFile: 'Zech.xml' },
  { id: 39, testament: 'OT', name: 'Malachi', usfm: 'MAL', shortName: 'Mal', aliases: ['mal', 'ml', 'malachi'], chapters: 4, morphhbFile: 'Mal.xml' },

  // New Testament (40–66)
  { id: 40, testament: 'NT', name: 'Matthew', usfm: 'MAT', shortName: 'Matt', aliases: ['mat', 'matt', 'mt', 'matthew'], chapters: 28, morphgntFile: '61-Mt-morphgnt.txt', sblgntAppFile: 'Matt.xml', tischendorfFile: 'MT.TSP', byzantineFile: 'MAT.csv' },
  { id: 41, testament: 'NT', name: 'Mark', usfm: 'MRK', shortName: 'Mark', aliases: ['mrk', 'mark', 'mk', 'mar'], chapters: 16, morphgntFile: '62-Mk-morphgnt.txt', sblgntAppFile: 'Mark.xml', tischendorfFile: 'MR.TSP', byzantineFile: 'MAR.csv' },
  { id: 42, testament: 'NT', name: 'Luke', usfm: 'LUK', shortName: 'Luke', aliases: ['luk', 'luke', 'lk', 'lu'], chapters: 24, morphgntFile: '63-Lk-morphgnt.txt', sblgntAppFile: 'Luke.xml', tischendorfFile: 'LU.TSP', byzantineFile: 'LUK.csv' },
  { id: 43, testament: 'NT', name: 'John', usfm: 'JHN', shortName: 'John', aliases: ['jhn', 'john', 'jn', 'joh'], chapters: 21, morphgntFile: '64-Jn-morphgnt.txt', sblgntAppFile: 'John.xml', tischendorfFile: 'JOH.TSP', byzantineFile: 'JOH.csv' },
  { id: 44, testament: 'NT', name: 'Acts', usfm: 'ACT', shortName: 'Acts', aliases: ['act', 'acts', 'ac'], chapters: 28, morphgntFile: '65-Ac-morphgnt.txt', sblgntAppFile: 'Acts.xml', tischendorfFile: 'AC.TSP', byzantineFile: 'ACT.csv' },
  { id: 45, testament: 'NT', name: 'Romans', usfm: 'ROM', shortName: 'Rom', aliases: ['rom', 'ro', 'rm', 'romans'], chapters: 16, morphgntFile: '66-Ro-morphgnt.txt', sblgntAppFile: 'Rom.xml', tischendorfFile: 'RO.TSP', byzantineFile: 'ROM.csv' },
  { id: 46, testament: 'NT', name: '1 Corinthians', usfm: '1CO', shortName: '1 Cor', aliases: ['1co', '1cor', '1corinthians', 'icorinthians'], chapters: 16, morphgntFile: '67-1Co-morphgnt.txt', sblgntAppFile: '1Cor.xml', tischendorfFile: '1CO.TSP', byzantineFile: '1CO.csv' },
  { id: 47, testament: 'NT', name: '2 Corinthians', usfm: '2CO', shortName: '2 Cor', aliases: ['2co', '2cor', '2corinthians', 'iicorinthians'], chapters: 13, morphgntFile: '68-2Co-morphgnt.txt', sblgntAppFile: '2Cor.xml', tischendorfFile: '2CO.TSP', byzantineFile: '2CO.csv' },
  { id: 48, testament: 'NT', name: 'Galatians', usfm: 'GAL', shortName: 'Gal', aliases: ['gal', 'ga', 'galatians'], chapters: 6, morphgntFile: '69-Ga-morphgnt.txt', sblgntAppFile: 'Gal.xml', tischendorfFile: 'GA.TSP', byzantineFile: 'GAL.csv' },
  { id: 49, testament: 'NT', name: 'Ephesians', usfm: 'EPH', shortName: 'Eph', aliases: ['eph', 'ephesians'], chapters: 6, morphgntFile: '70-Eph-morphgnt.txt', sblgntAppFile: 'Eph.xml', tischendorfFile: 'EPH.TSP', byzantineFile: 'EPH.csv' },
  { id: 50, testament: 'NT', name: 'Philippians', usfm: 'PHP', shortName: 'Phil', aliases: ['php', 'phil', 'philippians'], chapters: 4, morphgntFile: '71-Php-morphgnt.txt', sblgntAppFile: 'Phil.xml', tischendorfFile: 'PHP.TSP', byzantineFile: 'PHP.csv' },
  { id: 51, testament: 'NT', name: 'Colossians', usfm: 'COL', shortName: 'Col', aliases: ['col', 'colossians'], chapters: 4, morphgntFile: '72-Col-morphgnt.txt', sblgntAppFile: 'Col.xml', tischendorfFile: 'COL.TSP', byzantineFile: 'COL.csv' },
  { id: 52, testament: 'NT', name: '1 Thessalonians', usfm: '1TH', shortName: '1 Thess', aliases: ['1th', '1thess', '1thessalonians', 'ithessalonians'], chapters: 5, morphgntFile: '73-1Th-morphgnt.txt', sblgntAppFile: '1Thess.xml', tischendorfFile: '1TH.TSP', byzantineFile: '1TH.csv' },
  { id: 53, testament: 'NT', name: '2 Thessalonians', usfm: '2TH', shortName: '2 Thess', aliases: ['2th', '2thess', '2thessalonians', 'iithessalonians'], chapters: 3, morphgntFile: '74-2Th-morphgnt.txt', sblgntAppFile: '2Thess.xml', tischendorfFile: '2TH.TSP', byzantineFile: '2TH.csv' },
  { id: 54, testament: 'NT', name: '1 Timothy', usfm: '1TI', shortName: '1 Tim', aliases: ['1ti', '1tim', '1timothy', 'itimothy'], chapters: 6, morphgntFile: '75-1Ti-morphgnt.txt', sblgntAppFile: '1Tim.xml', tischendorfFile: '1TI.TSP', byzantineFile: '1TI.csv' },
  { id: 55, testament: 'NT', name: '2 Timothy', usfm: '2TI', shortName: '2 Tim', aliases: ['2ti', '2tim', '2timothy', 'iitimothy'], chapters: 4, morphgntFile: '76-2Ti-morphgnt.txt', sblgntAppFile: '2Tim.xml', tischendorfFile: '2TI.TSP', byzantineFile: '2TI.csv' },
  { id: 56, testament: 'NT', name: 'Titus', usfm: 'TIT', shortName: 'Titus', aliases: ['tit', 'titus'], chapters: 3, morphgntFile: '77-Tit-morphgnt.txt', sblgntAppFile: 'Titus.xml', tischendorfFile: 'TIT.TSP', byzantineFile: 'TIT.csv' },
  { id: 57, testament: 'NT', name: 'Philemon', usfm: 'PHM', shortName: 'Phlm', aliases: ['phm', 'phlm', 'philemon'], chapters: 1, morphgntFile: '78-Phm-morphgnt.txt', sblgntAppFile: 'Phlm.xml', tischendorfFile: 'PHM.TSP', byzantineFile: 'PHM.csv' },
  { id: 58, testament: 'NT', name: 'Hebrews', usfm: 'HEB', shortName: 'Heb', aliases: ['heb', 'he', 'hebrews'], chapters: 13, morphgntFile: '79-Heb-morphgnt.txt', sblgntAppFile: 'Heb.xml', tischendorfFile: 'HEB.TSP', byzantineFile: 'HEB.csv' },
  { id: 59, testament: 'NT', name: 'James', usfm: 'JAS', shortName: 'Jas', aliases: ['jas', 'jam', 'jm', 'james'], chapters: 5, morphgntFile: '80-Jas-morphgnt.txt', sblgntAppFile: 'Jas.xml', tischendorfFile: 'JAS.TSP', byzantineFile: 'JAM.csv' },
  { id: 60, testament: 'NT', name: '1 Peter', usfm: '1PE', shortName: '1 Pet', aliases: ['1pe', '1pet', '1peter', 'ipeter'], chapters: 5, morphgntFile: '81-1Pe-morphgnt.txt', sblgntAppFile: '1Pet.xml', tischendorfFile: '1PE.TSP', byzantineFile: '1PE.csv' },
  { id: 61, testament: 'NT', name: '2 Peter', usfm: '2PE', shortName: '2 Pet', aliases: ['2pe', '2pet', '2peter', 'iipeter'], chapters: 3, morphgntFile: '82-2Pe-morphgnt.txt', sblgntAppFile: '2Pet.xml', tischendorfFile: '2PE.TSP', byzantineFile: '2PE.csv' },
  { id: 62, testament: 'NT', name: '1 John', usfm: '1JN', shortName: '1 John', aliases: ['1jn', '1jo', '1john', 'ijohn'], chapters: 5, morphgntFile: '83-1Jn-morphgnt.txt', sblgntAppFile: '1John.xml', tischendorfFile: '1JO.TSP', byzantineFile: '1JO.csv' },
  { id: 63, testament: 'NT', name: '2 John', usfm: '2JN', shortName: '2 John', aliases: ['2jn', '2jo', '2john', 'iijohn'], chapters: 1, morphgntFile: '84-2Jn-morphgnt.txt', sblgntAppFile: '2John.xml', tischendorfFile: '2JO.TSP', byzantineFile: '2JO.csv' },
  { id: 64, testament: 'NT', name: '3 John', usfm: '3JN', shortName: '3 John', aliases: ['3jn', '3jo', '3john', 'iiijohn'], chapters: 1, morphgntFile: '85-3Jn-morphgnt.txt', sblgntAppFile: '3John.xml', tischendorfFile: '3JO.TSP', byzantineFile: '3JO.csv' },
  { id: 65, testament: 'NT', name: 'Jude', usfm: 'JUD', shortName: 'Jude', aliases: ['jud', 'jude'], chapters: 1, morphgntFile: '86-Jud-morphgnt.txt', sblgntAppFile: 'Jude.xml', tischendorfFile: 'JUDE.TSP', byzantineFile: 'JUD.csv' },
  { id: 66, testament: 'NT', name: 'Revelation', usfm: 'REV', shortName: 'Rev', aliases: ['rev', 're', 'apoc', 'revelation'], chapters: 22, morphgntFile: '87-Re-morphgnt.txt', sblgntAppFile: 'Rev.xml', tischendorfFile: 'RE.TSP', byzantineFile: 'REV.csv' },
];

export const BOOK_BY_ID = new Map<number, BookMeta>(BOOKS.map((b) => [b.id, b]));
export const BOOK_BY_USFM = new Map<string, BookMeta>(BOOKS.map((b) => [b.usfm, b]));

const ALIAS_MAP = new Map<string, BookMeta>();
for (const b of BOOKS) {
  ALIAS_MAP.set(b.name.toLowerCase().replace(/\s+/g, ''), b);
  ALIAS_MAP.set(b.usfm.toLowerCase(), b);
  ALIAS_MAP.set(b.shortName.toLowerCase().replace(/\s+/g, ''), b);
  for (const a of b.aliases) {
    ALIAS_MAP.set(a.toLowerCase().replace(/\s+/g, ''), b);
  }
}

export function findBook(query: string): BookMeta | undefined {
  const clean = query.trim().toLowerCase().replace(/[.\s]+/g, '');
  if (!clean) return undefined;
  const exact = ALIAS_MAP.get(clean);
  if (exact) return exact;
  return BOOKS.find(
    (b) =>
      b.name.toLowerCase().replace(/\s+/g, '').startsWith(clean) ||
      b.usfm.toLowerCase().startsWith(clean)
  );
}

export function parseReference(
  input: string
): { bookId: number; chapter: number; verse?: number } | null {
  const trimmed = input.trim();
  const match = trimmed.match(/^([1-3]?\s*[A-Za-z.]+(?:\s+of\s+[A-Za-z]+)?)\s*(\d+)(?:[:.,\s]+(\d+))?$/);
  if (!match) {
    // Check if it's just a book name
    const justBook = findBook(trimmed);
    if (justBook) return { bookId: justBook.id, chapter: 1 };
    return null;
  }
  const book = findBook(match[1]);
  if (!book) return null;
  const chapter = Math.max(1, Math.min(book.chapters, parseInt(match[2], 10)));
  const verse = match[3] ? Math.max(1, parseInt(match[3], 10)) : undefined;
  return { bookId: book.id, chapter, verse };
}

export const OT_BOOKS = BOOKS.filter((b) => b.testament === 'OT');
export const NT_BOOKS = BOOKS.filter((b) => b.testament === 'NT');
