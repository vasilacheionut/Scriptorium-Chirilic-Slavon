export type Direction = 'lat2cyr' | 'cyr2lat';
export type OrthoStyle = 'clasic' | 'slavon' | 'tranzitie';
export type DecodeMode = 'romanian' | 'slavonic';

export interface TitloEntry {
  key: string;
  cyrillic: string;
  expansion: string;
  meaningRo: string;
}

export const TITLO_DICTIONARY: TitloEntry[] = [
  { key: 'исъ', cyrillic: 'іи҃съ / ис҃ъ', expansion: 'Іисусъ', meaningRo: 'Iisus' },
  { key: 'іисъ', cyrillic: 'іи҃съ', expansion: 'Іисусъ', meaningRo: 'Iisus' },
  { key: 'іис', cyrillic: 'іи҃с', expansion: 'Іисус', meaningRo: 'Iisus' },
  { key: 'хсъ', cyrillic: 'хс҃ъ', expansion: 'Христосъ', meaningRo: 'Hristos' },
  { key: 'хрстосъ', cyrillic: 'хр҃стосъ', expansion: 'Христосъ', meaningRo: 'Hristos' },
  { key: 'хс', cyrillic: 'хс҃', expansion: 'Христос', meaningRo: 'Hristos' },
  { key: 'бгъ', cyrillic: 'бг҃ъ / б҃гъ', expansion: 'Богъ', meaningRo: 'Dumnezeu' },
  { key: 'бг', cyrillic: 'бг҃', expansion: 'Бог', meaningRo: 'Dumnezeu' },
  { key: 'бга', cyrillic: 'бг҃а', expansion: 'Бога', meaningRo: 'lui Dumnezeu' },
  { key: 'бгꙋ', cyrillic: 'бг҃ꙋ', expansion: 'Богу', meaningRo: 'lui Dumnezeu' },
  { key: 'бже', cyrillic: 'бж҃е', expansion: 'Боже', meaningRo: 'Dumnezeule' },
  { key: 'бжіи', cyrillic: 'бж҃іи', expansion: 'Божій', meaningRo: 'dumnezeiesc' },
  { key: 'бца', cyrillic: 'бц҃а', expansion: 'Богородица', meaningRo: 'Născătoarea de Dumnezeu (Bogorodița)' },
  { key: 'бцы', cyrillic: 'бц҃ы', expansion: 'Богородицы', meaningRo: 'Născătoarei de Dumnezeu' },
  { key: 'гдь', cyrillic: 'гд҃ь', expansion: 'Господь', meaningRo: 'Domnul' },
  { key: 'гсдь', cyrillic: 'гс҃дь', expansion: 'Господь', meaningRo: 'Domnul' },
  { key: 'гднь', cyrillic: 'гд҃нь', expansion: 'Господень', meaningRo: 'al Domnului' },
  { key: 'гда', cyrillic: 'гд҃а', expansion: 'Господа', meaningRo: 'pe Domnul' },
  { key: 'гдꙋ', cyrillic: 'гд҃ꙋ', expansion: 'Господу', meaningRo: 'Domnului' },
  { key: 'гди', cyrillic: 'гд҃и', expansion: 'Господи', meaningRo: 'Doamne' },
  { key: 'дхъ', cyrillic: 'дх҃ъ', expansion: 'Духъ', meaningRo: 'Duh' },
  { key: 'дха', cyrillic: 'дх҃а', expansion: 'Духа', meaningRo: 'Duhului' },
  { key: 'дхꙋ', cyrillic: 'дх҃ꙋ', expansion: 'Духу', meaningRo: 'Duhului' },
  { key: 'дхꙋлꙋи', cyrillic: 'дх҃ꙋлꙋи', expansion: 'Дꙋхꙋлꙋи', meaningRo: 'Duhului' },
  { key: 'дша', cyrillic: 'дш҃а', expansion: 'Душа', meaningRo: 'suflet' },
  { key: 'црство', cyrillic: 'цр҃ство', expansion: 'Царство', meaningRo: 'împărăție' },
  { key: 'црствіе', cyrillic: 'цр҃ствіе', expansion: 'Царствіе', meaningRo: 'împărăție' },
  { key: 'црь', cyrillic: 'цр҃ь', expansion: 'Царь', meaningRo: 'împărat' },
  { key: 'црѧ', cyrillic: 'цр҃ѧ', expansion: 'Царя', meaningRo: 'împăratului' },
  { key: 'нбо', cyrillic: 'нб҃о', expansion: 'Небо', meaningRo: 'cer' },
  { key: 'нбсное', cyrillic: 'нб҃сное', expansion: 'Небесное', meaningRo: 'ceresc' },
  { key: 'нбси', cyrillic: 'нб҃си', expansion: 'Небеси', meaningRo: 'ceruri' },
  { key: 'нбсѣхъ', cyrillic: 'нб҃сѣхъ', expansion: 'Небесѣхъ', meaningRo: 'în ceruri' },
  { key: 'сфнтъ', cyrillic: 'сф҃нтъ', expansion: 'Сфѫнтъ', meaningRo: 'sfânt' },
  { key: 'сфнт', cyrillic: 'сф҃нт', expansion: 'Сфѫнт', meaningRo: 'sfânt' },
  { key: 'стый', cyrillic: 'ст҃ый', expansion: 'Святый', meaningRo: 'sfântul' },
  { key: 'стыи', cyrillic: 'ст҃ыи', expansion: 'Святый', meaningRo: 'sfântul' },
  { key: 'стаѧ', cyrillic: 'ст҃аѧ', expansion: 'Святая', meaningRo: 'sfânta' },
  { key: 'стое', cyrillic: 'ст҃ое', expansion: 'Святое', meaningRo: 'sfânta' },
  { key: 'стаго', cyrillic: 'ст҃аго', expansion: 'Святаго', meaningRo: 'sfântului' },
  { key: 'апслъ', cyrillic: 'ап҃слъ', expansion: 'Апостолъ', meaningRo: 'apostol' },
  { key: 'аплъ', cyrillic: 'ап҃лъ', expansion: 'Апостолъ', meaningRo: 'apostol' },
  { key: 'евгліе', cyrillic: 'єѵ҃гліе', expansion: 'Евангеліе', meaningRo: 'evanghelie' },
  { key: 'єѵгліе', cyrillic: 'єѵ҃гліе', expansion: 'Евангеліе', meaningRo: 'evanghelie' },
  { key: 'члвѣкъ', cyrillic: 'чл҃вѣкъ', expansion: 'Человѣкъ', meaningRo: 'om' },
  { key: 'члкъ', cyrillic: 'чл҃къ', expansion: 'Человѣкъ', meaningRo: 'om' },
  { key: 'снъ', cyrillic: 'сн҃ъ', expansion: 'Сынъ', meaningRo: 'fiu' },
  { key: 'сна', cyrillic: 'сн҃а', expansion: 'Сына', meaningRo: 'fiului' },
  { key: 'оцъ', cyrillic: 'оц҃ъ', expansion: 'Отецъ', meaningRo: 'tată' },
  { key: 'отцъ', cyrillic: 'от҃цъ', expansion: 'Отецъ', meaningRo: 'tată' },
  { key: 'мти', cyrillic: 'мт҃и', expansion: 'Мати', meaningRo: 'maică' },
  { key: 'два', cyrillic: 'дв҃а', expansion: 'Дѣва', meaningRo: 'fecioară' },
  { key: 'пррокъ', cyrillic: 'пр҃рокъ', expansion: 'Пророкъ', meaningRo: 'proroc' },
  { key: 'млтва', cyrillic: 'мл҃тва', expansion: 'Молитва', meaningRo: 'rugăciune' },
  { key: 'млсть', cyrillic: 'мл҃сть', expansion: 'Милость', meaningRo: 'milă' },
  { key: 'спсъ', cyrillic: 'сп҃съ', expansion: 'Спасъ', meaningRo: 'Mântuitor' },
  { key: 'спсеніе', cyrillic: 'сп҃сеніе', expansion: 'Спасеніе', meaningRo: 'mântuire' },
  { key: 'крстъ', cyrillic: 'кр҃стъ', expansion: 'Крестъ', meaningRo: 'cruce' },
  { key: 'англъ', cyrillic: 'ан҃глъ', expansion: 'Ангелъ', meaningRo: 'înger' },
  { key: 'іерлимъ', cyrillic: 'іер҃лимъ', expansion: 'Іерусалимъ', meaningRo: 'Ierusalim' },
  { key: 'мчнкъ', cyrillic: 'мч҃нкъ', expansion: 'Мученикъ', meaningRo: 'mucenic' }
];

const TITLO_MAP = new Map<string, TitloEntry>(
  TITLO_DICTIONARY.map((entry) => [entry.key, entry])
);

const COMBINING_SLAVONIC_MARKS = /[\u0300-\u036F\u0483-\u0489\u2DE0-\u2DFF\uA66F-\uA67D\uA69E\uA69F]/g;

function preserveCase(orig: string, repl: string): string {
  if (orig === orig.toUpperCase() && orig !== orig.toLowerCase()) {
    return repl.toUpperCase();
  }
  if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) {
    return repl.charAt(0).toUpperCase() + repl.slice(1);
  }
  return repl;
}

export function latinToCyrillic(text: string, style: OrthoStyle = 'clasic'): string {
  if (!text) return '';
  let res = text;

  const rules: Array<[RegExp, (m: string, ...args: string[]) => string]> = [
    [/chea/gi, (m) => preserveCase(m, style === 'tranzitie' ? 'кеа' : 'кѣ')],
    [/ghea/gi, (m) => preserveCase(m, style === 'tranzitie' ? 'геа' : 'гѣ')],
    [/cea/gi, (m) => preserveCase(m, style === 'tranzitie' ? 'чеа' : 'чѣ')],
    [/gea/gi, (m) => preserveCase(m, style === 'tranzitie' ? 'џеа' : 'џѣ')],
    [/ghe/gi, (m) => preserveCase(m, 'ге')],
    [/ghi/gi, (m) => preserveCase(m, style === 'clasic' ? 'ги' : 'гі')],
    [/che/gi, (m) => preserveCase(m, 'ке')],
    [/chi/gi, (m) => preserveCase(m, style === 'clasic' ? 'ки' : 'кі')],
    [/ge/gi, (m) => preserveCase(m, 'џе')],
    [/gi/gi, (m) => preserveCase(m, style === 'clasic' ? 'џи' : 'џі')],
    [/ce/gi, (m) => preserveCase(m, 'че')],
    [/ci/gi, (m) => preserveCase(m, style === 'clasic' ? 'чи' : 'чі')],
    [/șt|şt/gi, (m) => preserveCase(m, 'щ')],
    [/ea/gi, (m) => preserveCase(m, style === 'tranzitie' ? 'еа' : 'ѣ')],
    [/ia/gi, (m) => preserveCase(m, style === 'slavon' ? 'ꙗ' : 'я')],
    [/iu/gi, (m) => preserveCase(m, 'ю')],
    [/oa/gi, (m) => preserveCase(m, style === 'slavon' ? 'ѡа' : 'оа')],
    [/(^|[^a-zA-ZăâîșțĂÂÎȘȚ])în/gi, (m, sep = '') => sep + preserveCase(m.slice(sep.length), style === 'clasic' ? 'ꙟн' : style === 'tranzitie' ? 'în' : 'ѫн')],
    [/(^|[^a-zA-ZăâîșțĂÂÎȘȚ])îm/gi, (m, sep = '') => sep + preserveCase(m.slice(sep.length), style === 'clasic' ? 'ꙟм' : style === 'tranzitie' ? 'îm' : 'ѫм')]
  ];

  for (const [regex, fn] of rules) {
    res = res.replace(regex, fn);
  }

  const charMap: Record<string, string> =
    style === 'tranzitie'
      ? {
          a: 'а', A: 'А', ă: 'ă', Ă: 'Ă', â: 'î', Â: 'Î', î: 'î', Î: 'Î',
          b: 'б', B: 'Б', c: 'к', C: 'К', d: 'd', D: 'D', e: 'е', E: 'Е',
          f: 'ф', F: 'Ф', g: 'г', G: 'Г', h: 'х', H: 'Х', i: 'і', I: 'І',
          j: 'j', J: 'J', k: 'к', K: 'К', l: 'л', L: 'Л', m: 'м', M: 'М',
          n: 'n', N: 'N', o: 'о', O: 'О', p: 'п', P: 'П', q: 'к', Q: 'К',
          r: 'р', R: 'Р', s: 's', S: 'S', ș: 'ш', Ș: 'Ш', ş: 'ш', Ş: 'Ш',
          t: 't', T: 'T', ț: 'ц', Ț: 'Ц', ţ: 'ц', Ţ: 'Ц', u: 'у', U: 'У',
          v: 'в', V: 'В', w: 'в', W: 'В', x: 'кс', X: 'КС', y: 'і', Y: 'І',
          z: 'z', Z: 'Z'
        }
      : {
          a: 'а', A: 'А', ă: 'ъ', Ă: 'Ъ', â: 'ѫ', Â: 'Ѫ', î: 'ѫ', Î: 'Ѫ',
          b: 'б', B: 'Б', c: 'к', C: 'К', d: 'д', D: 'Д', e: 'е', E: 'Е',
          f: 'ф', F: 'Ф', g: 'г', G: 'Г', h: 'х', H: 'Х',
          i: style === 'slavon' ? 'і' : 'и', I: style === 'slavon' ? 'І' : 'И',
          j: 'ж', J: 'Ж', k: 'к', K: 'К', l: 'л', L: 'Л', m: 'м', M: 'М',
          n: 'н', N: 'Н',
          o: style === 'slavon' ? 'ѡ' : 'о', O: style === 'slavon' ? 'Ѡ' : 'О',
          p: 'п', P: 'П', q: 'к', Q: 'К', r: 'р', R: 'Р', s: 'с', S: 'С',
          ș: 'ш', Ș: 'Ш', ş: 'ш', Ş: 'Ш', t: 'т', T: 'Т',
          ț: 'ц', Ț: 'Ц', ţ: 'ц', Ţ: 'Ц', u: 'ꙋ', U: style === 'slavon' ? 'Ѹ' : 'Ꙋ',
          v: 'в', V: 'В', w: 'в', W: 'В', x: 'ѯ', X: 'Ѯ',
          y: 'і', Y: 'І', z: 'з', Z: 'З'
        };

  let out = '';
  for (const ch of res) {
    out += charMap[ch] ?? ch;
  }

  if (style === 'slavon') {
    out = out.replace(/([бвгджѕзклмнпрстфхцчшщџ])(?=\s|$|[.,;:!?«»„”"'—–…])/gi, '$1ъ');
  }

  return out;
}

const CYR_CHAR_MAP: Record<string, string> = {
  'а': 'a', 'А': 'A', 'б': 'b', 'Б': 'B', 'в': 'v', 'В': 'V',
  'г': 'g', 'Г': 'G', 'д': 'd', 'Д': 'D', 'е': 'e', 'Е': 'E',
  'є': 'e', 'Є': 'E', 'ё': 'io', 'Ё': 'Io', 'ж': 'j', 'Ж': 'J',
  'ѕ': 'z', 'Ѕ': 'Z', 'з': 'z', 'З': 'Z', 'и': 'i', 'И': 'I',
  'і': 'i', 'І': 'I', 'ї': 'i', 'Ї': 'I', 'й': 'i', 'Й': 'I',
  'к': 'c', 'К': 'C', 'л': 'l', 'Л': 'L', 'м': 'm', 'М': 'M',
  'н': 'n', 'Н': 'N', 'о': 'o', 'О': 'O', 'ѡ': 'o', 'Ѡ': 'O',
  'ѿ': 'ot', 'Ѿ': 'Ot', 'п': 'p', 'П': 'P', 'р': 'r', 'Р': 'R',
  'с': 's', 'С': 'S', 'т': 't', 'Т': 'T', 'у': 'u', 'У': 'U',
  'ꙋ': 'u', 'Ꙋ': 'U', 'Ѹ': 'U', 'ѹ': 'u', 'ф': 'f', 'Ф': 'F', 'х': 'h', 'Х': 'H',
  'ц': 'ț', 'Ц': 'Ț', 'ч': 'c', 'Ч': 'C', 'ш': 'ș', 'Ш': 'Ș',
  'щ': 'șt', 'Щ': 'Șt', 'ъ': 'ă', 'Ъ': 'Ă', 'ы': 'î', 'Ы': 'Î',
  'ь': '', 'Ь': '', 'ѣ': 'ea', 'Ѣ': 'Ea', 'ю': 'iu', 'Ю': 'Iu',
  'я': 'ia', 'Я': 'Ia', 'ꙗ': 'ia', 'Ꙗ': 'Ia', 'ѥ': 'ie', 'Ѥ': 'Ie',
  'ѧ': 'ia', 'Ѧ': 'Ia', 'ѫ': 'î', 'Ѫ': 'Î', 'ѩ': 'ia', 'Ѩ': 'Ia',
  'ѭ': 'î', 'Ѭ': 'Î', 'ꙟ': 'în', 'Ꙟ': 'În', 'ѯ': 'x', 'Ѯ': 'X',
  'ѱ': 'ps', 'Ѱ': 'Ps', 'ѳ': 't', 'Ѳ': 'T', 'ѵ': 'i', 'Ѵ': 'I',
  'џ': 'g', 'Џ': 'G'
};

export function cyrillicToLatin(text: string, mode: DecodeMode = 'romanian'): string {
  if (!text) return '';

  // 1. Expand Nomina Sacra / Titlo abbreviations strictly when marked with titlo/pokrytie
  // so plain words like "два" (doi) are never confused with "дв҃а" (Fecioară).
  let res = text.replace(/[\u0400-\u052F\u2DE0-\u2DFF\uA640-\uA69F]+/g, (word) => {
    const hasTitlo = /[\u0483\u0487]/.test(word);
    const stripped = word.replace(COMBINING_SLAVONIC_MARKS, '').toLowerCase();
    const hit = TITLO_MAP.get(stripped);
    if (hit && hasTitlo) {
      const found = hit.meaningRo;
      const lettersOnly = word.replace(COMBINING_SLAVONIC_MARKS, '');
      const hasCasedLetters = lettersOnly !== lettersOnly.toLowerCase();
      const isAllUpperWord =
        hasCasedLetters &&
        lettersOnly.length > 1 &&
        lettersOnly === lettersOnly.toUpperCase() &&
        !found.includes(' ');
      if (isAllUpperWord) {
        return found.toUpperCase();
      }
      return word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()
        ? found.charAt(0).toUpperCase() + found.slice(1)
        : found;
    }
    return word.replace(COMBINING_SLAVONIC_MARKS, '');
  });

  // 2. Remove final silent hard sign (ъ) in Church Slavonic mode only;
  // in Romanian Cyrillic, final ъ normally represents the vowel ă (e.g. съ → să, апъ → apă).
  if (mode === 'slavonic') {
    res = res.replace(/([бвгджѕзклмнпрстфхцчшщџ])ъ(?=\s|$|[.,;:!?«»„”"'‘’—–…()[\]])/gi, '$1');
  }

  // 3. Digraphs and contextual rules (preserve ALL-CAPS when surrounded by uppercase Cyrillic)
  const isUpperCyrWord = (str: string, offset: number, matchLen: number): boolean => {
    const prev = offset > 0 ? str[offset - 1] : '';
    const next = offset + matchLen < str.length ? str[offset + matchLen] : '';
    const isUp = (ch: string) => Boolean(ch) && ch === ch.toUpperCase() && ch !== ch.toLowerCase();
    return isUp(prev) || isUp(next);
  };

  res = res
    .replace(/оу|оѵ|ѡу/gi, (m) => preserveCase(m, 'u'))
    .replace(/ꙟ(?=[нм])/gi, (m) => (m === 'Ꙟ' ? 'Î' : 'î'));

  if (mode === 'romanian') {
    res = res
      .replace(/к(?=[еєиіѣ])/gi, (m, off: number, str: string) =>
        m === 'К' ? (isUpperCyrWord(str, off, 1) ? 'CH' : 'Ch') : 'ch'
      )
      .replace(/г(?=[еєиіѣ])/gi, (m, off: number, str: string) =>
        m === 'Г' ? (isUpperCyrWord(str, off, 1) ? 'GH' : 'Gh') : 'gh'
      );
  }

  res = res
    .replace(/ч(?![еєиіѣ])/gi, (m, off: number, str: string) =>
      m === 'Ч' ? (isUpperCyrWord(str, off, 1) ? 'CI' : 'Ci') : 'ci'
    )
    .replace(/џ(?![еєиіѣ])/gi, (m, off: number, str: string) =>
      m === 'Џ' ? (isUpperCyrWord(str, off, 1) ? 'GI' : 'Gi') : 'gi'
    );

  // Multi-letter uppercase Cyrillic glyphs (e.g. ЩЕФАН -> ȘTEFAN, GEAM -> GEAM)
  const MULTI_CHAR_UPPER: Record<string, string> = {
    'Щ': 'ȘT', 'Ѣ': 'EA', 'Ю': 'IU', 'Я': 'IA', 'Ꙗ': 'IA',
    'Ѥ': 'IE', 'Ѧ': 'IA', 'Ѩ': 'IA', 'Ꙟ': 'ÎN', 'Ѱ': 'PS', 'Ѿ': 'OT', 'Ё': 'IO'
  };

  let out = '';
  for (let i = 0; i < res.length; i++) {
    const ch = res[i];
    if (MULTI_CHAR_UPPER[ch] && isUpperCyrWord(res, i, 1)) {
      out += MULTI_CHAR_UPPER[ch];
    } else {
      out += CYR_CHAR_MAP[ch] !== undefined ? CYR_CHAR_MAP[ch] : ch;
    }
  }

  // In Romanian decoding mode, apply standard DOOM3 orthography (â inside words,
  // while keeping î after prefixes like ne-, re-, pre-, sub-, de-, auto-, semi-, bine-)
  if (mode === 'romanian') {
    const DOOM3_I_PREFIXES = new Set([
      'ne', 're', 'pre', 'sub', 'de', 'auto', 'semi', 'bine', 'supra', 'contra', 'multi', 'anti', 'dez', 'stră'
    ]);
    out = out.replace(/[a-zA-ZăâîșțĂÂÎȘȚ]+/g, (word) => {
      if (!/[îÎ]/.test(word)) return word;
      return word.replace(/([a-zA-ZăâîșțĂÂÎȘȚ])([îÎ])(?=[a-zA-ZăâîșțĂÂÎȘȚ])/g, (match, prev: string, curr: string, off: number) => {
        const prefix = word.slice(0, off + 1).toLowerCase();
        if (DOOM3_I_PREFIXES.has(prefix)) {
          return match;
        }
        return prev + (curr === 'Î' ? 'Â' : 'â');
      });
    });
  }

  return out;
}

export interface InterlinearToken {
  id: number;
  source: string;
  target: string;
  isWord: boolean;
  titloEntry?: TitloEntry;
  cyrillicNumber?: number | null;
}

export function analyzeInterlinear(
  text: string,
  direction: Direction,
  orthoStyle: OrthoStyle,
  decodeMode: DecodeMode
): InterlinearToken[] {
  if (!text) return [];
  const rawTokens = text.split(/(\s+)/);
  return rawTokens
    .filter((t) => t.length > 0)
    .map((token, idx) => {
      const isWhitespace = /^\s+$/.test(token);
      if (isWhitespace) {
        return { id: idx, source: token, target: token, isWord: false };
      }

      const cleanToken = token.replace(/[.,;:!?«»„”"'()[\]—–…‘’]/g, '');
      const strippedLower = cleanToken
        .replace(COMBINING_SLAVONIC_MARKS, '')
        .toLowerCase();

      const hasTitloMark = /[\u0483\u0487]/.test(token);
      const titloEntry =
        direction === 'cyr2lat' && hasTitloMark
          ? TITLO_MAP.get(strippedLower)
          : undefined;

      const cyrillicNumber =
        direction === 'cyr2lat' && (hasTitloMark || token.includes('҂'))
          ? cyrillicToNumber(cleanToken)
          : null;

      const target =
        direction === 'lat2cyr'
          ? latinToCyrillic(token, orthoStyle)
          : cyrillicToLatin(token, decodeMode);

      return {
        id: idx,
        source: token,
        target,
        isWord: true,
        titloEntry,
        cyrillicNumber
      };
    });
}

// Cyrillic Numerals (Cifre Chirilice) — single source of truth shared with NumeralsView
export const CYRILLIC_NUMERIC_VALUES: Record<string, number> = {
  'а': 1, 'в': 2, 'г': 3, 'д': 4, 'е': 5, 'є': 5, 'ѕ': 6, 'з': 7, 'и': 8, 'ѳ': 9,
  'і': 10, 'ї': 10, 'к': 20, 'л': 30, 'м': 40, 'н': 50, 'ѯ': 60, 'о': 70, 'п': 80, 'ч': 90,
  'р': 100, 'с': 200, 'т': 300, 'у': 400, 'ꙋ': 400, 'ѹ': 400, 'ѵ': 400, 'ф': 500, 'х': 600,
  'ѱ': 700, 'ѡ': 800, 'ѿ': 800, 'ц': 900
};

export function cyrillicToNumber(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw
    .toLowerCase()
    .replace(/[\u0483\u0487\s]/g, '');

  if (!cleaned) return null;

  let total = 0;
  let multiplier = 1;
  let matchedDigits = 0;

  for (const ch of cleaned) {
    if (ch === '҂') {
      // Reject consecutive thousands signs (e.g. "҂҂а")
      if (multiplier !== 1) {
        return null;
      }
      multiplier = 1000;
      continue;
    }
    const val = CYRILLIC_NUMERIC_VALUES[ch];
    if (val === undefined) {
      return null;
    }
    total += val * multiplier;
    multiplier = 1;
    matchedDigits += 1;
  }

  // Reject trailing dangling thousands sign (e.g. "҂а҂")
  if (multiplier !== 1) {
    return null;
  }

  return matchedDigits > 0 ? total : null;
}

const HUNDREDS: Record<number, string> = {
  100: 'р', 200: 'с', 300: 'т', 400: 'ꙋ', 500: 'ф', 600: 'х', 700: 'ѱ', 800: 'ѡ', 900: 'ц'
};
const TENS: Record<number, string> = {
  10: 'і', 20: 'к', 30: 'л', 40: 'м', 50: 'н', 60: 'ѯ', 70: 'о', 80: 'п', 90: 'ч'
};
const UNITS: Record<number, string> = {
  1: 'а', 2: 'в', 3: 'г', 4: 'д', 5: 'е', 6: 'ѕ', 7: 'з', 8: 'и', 9: 'ѳ'
};

export function numberToCyrillic(num: number): string {
  if (!Number.isInteger(num) || num <= 0 || num > 9999) return '';

  let remaining = num;
  let out = '';

  const thousands = Math.floor(remaining / 1000);
  if (thousands > 0) {
    out += '҂' + (UNITS[thousands] || '');
    remaining %= 1000;
  }

  const hundreds = Math.floor(remaining / 100) * 100;
  if (hundreds > 0) {
    out += HUNDREDS[hundreds] || '';
    remaining %= 100;
  }

  // Slavic / Romanian manuscript rule: 11-19 invert unit before ten (e.g. 14 = ді)
  if (remaining >= 11 && remaining <= 19) {
    const unit = remaining - 10;
    out += (UNITS[unit] || '') + 'і';
  } else {
    const tens = Math.floor(remaining / 10) * 10;
    if (tens > 0) {
      out += TENS[tens] || '';
      remaining %= 10;
    }
    if (remaining > 0) {
      out += UNITS[remaining] || '';
    }
  }

  // Place titlo (U+0483) before the last letter (or on the sole letter)
  if (out.length === 1) {
    return out + '\u0483';
  }
  if (out.length > 1) {
    return out.slice(0, -1) + '\u0483' + out.slice(-1);
  }
  return out;
}

export function preparePhoneticForSpeech(
  rawText: string,
  langMode: 'ro' | 'slav',
  decodeMode: DecodeMode
): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  if (langMode === 'slav') {
    return trimmed.replace(COMBINING_SLAVONIC_MARKS, '');
  }
  if (/[\u0400-\u052F\u2DE0-\u2DFF\uA640-\uA69F]/.test(trimmed)) {
    return cyrillicToLatin(trimmed, decodeMode);
  }
  return trimmed;
}
