export interface ExampleDocument {
  id: string;
  label: string;
  sourceInfo: string;
  direction: 'lat2cyr' | 'cyr2lat';
  decodeMode?: 'romanian' | 'slavonic';
  text: string;
}

export const EXAMPLES: ExampleDocument[] = [
  {
    id: 'facerea',
    label: 'Facerea 1:1–2',
    sourceInfo: 'Cartea Facerii (Geneza) 1:1–2 — Biblia Sinodală (ediția BOR)',
    direction: 'lat2cyr',
    text: 'La început a făcut Dumnezeu cerul și pământul. Și pământul era netocmit și gol. Întuneric era deasupra adâncului și Duhul lui Dumnezeu Se purta pe deasupra apelor.'
  },
  {
    id: 'psalm_22',
    label: 'Psalmul 22:1–4',
    sourceInfo: 'Psalmul 22 (23), versetele 1–4 — Biblia Sinodală (ediția BOR)',
    direction: 'lat2cyr',
    text: 'Domnul mă paște și nimic nu-mi va lipsi. La loc de pășune, acolo m-a sălășluit; la apa odihnei m-a hrănit. Sufletul meu l-a întors, povățuitu-m-a pe căile dreptății, pentru numele Lui. Că de voi și umbla în mijlocul morții, nu mă voi teme de rele; că Tu cu mine ești.'
  },
  {
    id: 'matei_ro',
    label: 'Matei 4:17–18',
    sourceInfo: 'Evanghelia după Matei 4:17–18 — Biblia Sinodală (ediția BOR)',
    direction: 'lat2cyr',
    text: 'De atunci a început Iisus să propovăduiască și să spună: Pocăiți-vă, căci s-a apropiat împărăția cerurilor. Pe când umbla pe lângă Marea Galileii, a văzut pe doi frați, pe Simon ce se numește Petru și pe Andrei, fratele lui, care aruncau mreaja în mare, căci erau pescari.'
  },
  {
    id: 'tatal_nostru',
    label: 'Tatăl Nostru',
    sourceInfo: 'Rugăciunea domnească (Matei 6:9–13) — textul liturgic oficial (BOR)',
    direction: 'lat2cyr',
    text: 'Tatăl nostru, Care ești în ceruri, sfințească-Se numele Tău, vie împărăția Ta, fie voia Ta, precum în cer, așa și pe pământ. Pâinea noastră cea de toate zilele dă-ne-o nouă astăzi și ne iartă nouă greșelile noastre, precum și noi iertăm greșiților noștri. Și nu ne duce pe noi în ispită, ci ne izbăvește de cel rău.'
  },
  {
    id: 'ioan_1',
    label: 'Ioan 1:1–5',
    sourceInfo: 'Evanghelia după Ioan 1:1–5 — Biblia Sinodală (ediția BOR)',
    direction: 'lat2cyr',
    text: 'La început era Cuvântul și Cuvântul era la Dumnezeu și Dumnezeu era Cuvântul. Acesta era întru început la Dumnezeu. Toate prin El s-au făcut; și fără El nimic nu s-a făcut din ce s-a făcut. Întru El era viața și viața era lumina oamenilor. Și lumina luminează în întuneric și întunericul nu a cuprins-o.'
  },
  {
    id: 'corinteni_13',
    label: '1 Corinteni 13:4–7',
    sourceInfo: 'Epistola întâi către Corinteni 13:4–7 — Biblia Sinodală (ediția BOR)',
    direction: 'lat2cyr',
    text: 'Dragostea îndelung rabdă; dragostea este binevoitoare, dragostea nu pizmuiește, nu se laudă, nu se trufește. Dragostea nu se poartă cu necuviință, nu caută ale sale, nu se aprinde de mânie, nu gândește răul. Nu se bucură de nedreptate, ci se bucură de adevăr. Toate le suferă, toate le crede, toate le nădăjduiește, toate le rabdă.'
  }
];

export interface GuideGlyph {
  glyph: string;
  name: string;
  phonetic: string;
  numericValue?: string;
  example: string;
  category: 'baza' | 'romanesc' | 'slavon';
}

export const CYRILLIC_GUIDE: GuideGlyph[] = [
  { glyph: 'А а', name: 'Az', phonetic: 'a', numericValue: '1', example: 'апъ (apă)', category: 'baza' },
  { glyph: 'Б б', name: 'Buche', phonetic: 'b', example: 'бꙋнъ (bună)', category: 'baza' },
  { glyph: 'В в', name: 'Vede', phonetic: 'v', numericValue: '2', example: 'вѣк (veac)', category: 'baza' },
  { glyph: 'Г г', name: 'Glagol', phonetic: 'g / gh (înainte de e, i)', numericValue: '3', example: 'гѫнд (gând), гем (ghem)', category: 'baza' },
  { glyph: 'Д д', name: 'Dobro', phonetic: 'd', numericValue: '4', example: 'домн (domn)', category: 'baza' },
  { glyph: 'Е е / Є є', name: 'Est', phonetic: 'e / ie', numericValue: '5', example: 'ел (el), єꙋ (eu)', category: 'baza' },
  { glyph: 'Ж ж', name: 'Juvete', phonetic: 'j', example: 'жꙋдец (județ)', category: 'baza' },
  { glyph: 'Ѕ ѕ', name: 'Zelo', phonetic: 'dz (mold.) / z', numericValue: '6', example: 'ѕиꙋа (ziua)', category: 'slavon' },
  { glyph: 'З з', name: 'Zemlea', phonetic: 'z', numericValue: '7', example: 'зи (zi)', category: 'baza' },
  { glyph: 'И и / І і', name: 'Ije / I', phonetic: 'i', numericValue: '8 / 10', example: 'инимъ (inimă)', category: 'baza' },
  { glyph: 'К к', name: 'Caco', phonetic: 'c / ch (înainte de e, i)', numericValue: '20', example: 'касъ (casă), кип (chip)', category: 'baza' },
  { glyph: 'Л л', name: 'Liude', phonetic: 'l', numericValue: '30', example: 'лꙋминъ (lumină)', category: 'baza' },
  { glyph: 'М м', name: 'Mislete', phonetic: 'm', numericValue: '40', example: 'мамъ (mamă)', category: 'baza' },
  { glyph: 'Н н', name: 'Naș', phonetic: 'n', numericValue: '50', example: 'ноапте (noapte)', category: 'baza' },
  { glyph: 'О о / Ѡ ѡ', name: 'On / Omega', phonetic: 'o', numericValue: '70 / 800', example: 'ом (om), ѡм (om)', category: 'slavon' },
  { glyph: 'Ѿ ѿ', name: 'Ot', phonetic: 'ot (din / de la)', example: 'ѿтолѣ (de atunci)', category: 'slavon' },
  { glyph: 'П п', name: 'Pocoi', phonetic: 'p', numericValue: '80', example: 'паче (pace)', category: 'baza' },
  { glyph: 'Р р', name: 'Râți', phonetic: 'r', numericValue: '100', example: 'рог (rog)', category: 'baza' },
  { glyph: 'С с', name: 'Slovo', phonetic: 's', numericValue: '200', example: 'соаре (soare)', category: 'baza' },
  { glyph: 'Т т', name: 'Tverdo', phonetic: 't', numericValue: '300', example: 'татъл (tatăl)', category: 'baza' },
  { glyph: 'Ѹ ꙋ / Оу оу', name: 'Uc', phonetic: 'u', numericValue: '400', example: 'ꙋн (un), оученїе (învățătură)', category: 'slavon' },
  { glyph: 'Ф ф', name: 'Fert (Fârtă)', phonetic: 'f', numericValue: '500', example: 'фрате (frate)', category: 'baza' },
  { glyph: 'Х х', name: 'Her', phonetic: 'h', numericValue: '600', example: 'хар (har)', category: 'baza' },
  { glyph: 'Ц ц', name: 'Țî', phonetic: 'ț', numericValue: '900', example: 'царъ (țară)', category: 'romanesc' },
  { glyph: 'Ч ч', name: 'Cerv', phonetic: 'ce / ci', numericValue: '90', example: 'чер (cer), атꙋнчи (atunci)', category: 'baza' },
  { glyph: 'Џ џ', name: 'Gea', phonetic: 'ge / gi', example: 'џем (gem), џинере (ginere)', category: 'romanesc' },
  { glyph: 'Ш ш', name: 'Șa', phonetic: 'ș', example: 'ши (și)', category: 'baza' },
  { glyph: 'Щ щ', name: 'Ștea', phonetic: 'șt', example: 'шти (ști)', category: 'baza' },
  { glyph: 'Ъ ъ', name: 'Ier mare', phonetic: 'ă (sau mut final)', example: 'масъ (masă)', category: 'romanesc' },
  { glyph: 'Ь ь', name: 'Ier mic', phonetic: 'i scurt / mut', example: 'черюль (ceriul)', category: 'slavon' },
  { glyph: 'Ѣ ѣ', name: 'Iat', phonetic: 'ea / e', example: 'лѣгън (leagăn)', category: 'romanesc' },
  { glyph: 'Ю ю', name: 'Iu', phonetic: 'iu', example: 'юбире (iubire)', category: 'baza' },
  { glyph: 'Я я / Ꙗ ꙗ', name: 'Ia', phonetic: 'ia', example: 'ярнъ (iarnă)', category: 'baza' },
  { glyph: 'Ѧ ѧ', name: 'Ius mic', phonetic: 'ia / ea', example: 'вѧцъ (viață)', category: 'slavon' },
  { glyph: 'Ѫ ѫ', name: 'Ius mare', phonetic: 'î / â', example: 'пъмѫнт (pământ)', category: 'romanesc' },
  { glyph: 'Ꙟ ꙟ', name: 'În (românesc)', phonetic: 'în / îm', example: 'ꙟнчерк (încerc)', category: 'romanesc' },
  { glyph: 'Ѯ ѯ', name: 'Csi', phonetic: 'x', numericValue: '60', example: 'алеѯандрꙋ (Alexandru)', category: 'slavon' },
  { glyph: 'Ѱ ѱ', name: 'Psi', phonetic: 'ps', numericValue: '700', example: 'ѱалм (psalm)', category: 'slavon' },
  { glyph: 'Ѳ ѳ', name: 'Fita', phonetic: 't / th / f', numericValue: '9', example: 'ѳеодор (Teodor)', category: 'slavon' },
  { glyph: 'Ѵ ѵ', name: 'Ijița', phonetic: 'i / v', numericValue: '400', example: 'мѵр (mir)', category: 'slavon' }
];

export interface KeyboardKeyMeta {
  ch: string;
  hint: string;
  title: string;
  isDiacritic?: boolean;
}

export const SPECIAL_KEYBOARD_CHARS = [
  'ѣ', 'ѧ', 'ѫ', 'ꙟ', 'ꙋ', 'ѹ', 'ѡ', 'ѿ', 'і', 'ъ', 'ь', 'ѕ', 'ѯ', 'ѱ', 'ѳ', 'ѵ', 'џ', 'ꙗ', 'ѥ', '҃', '҂'
];

export const BASE_KEYBOARD_CHARS = [
  'а', 'б', 'в', 'г', 'д', 'е', 'є', 'ж', 'з', 'и', 'к', 'л', 'м', 'н', 'о', 'п', 'р', 'с', 'т', 'ф', 'х', 'ц', 'ч', 'ш', 'щ', 'ю', 'я'
];

export const CYRILLIC_KEYBOARD_MAP: Record<string, { hint: string; title: string }> = {
  'ѣ': { hint: 'ea', title: 'Iat — ea / e' },
  'ѧ': { hint: 'ia/ea', title: 'Ius mic — ia / ea' },
  'ѫ': { hint: 'î/â', title: 'Ius mare — î / â' },
  'ꙟ': { hint: 'în/îm', title: 'În (românesc) — în / îm' },
  'ꙋ': { hint: 'u', title: 'Uc (monograf) — u' },
  'ѹ': { hint: 'u', title: 'Uc — u' },
  'ѡ': { hint: 'o', title: 'Omega — o' },
  'ѿ': { hint: 'ot', title: 'Ot — ot (din / de la)' },
  'і': { hint: 'i', title: 'I zecimal — i' },
  'ъ': { hint: 'ă', title: 'Ier mare — ă (sau mut final în slavonă)' },
  'ь': { hint: 'mut', title: 'Ier mic — i scurt / mut' },
  'ѕ': { hint: 'dz/z', title: 'Zelo — dz (mold.) / z' },
  'ѯ': { hint: 'x', title: 'Csi — x (cs / ks)' },
  'ѱ': { hint: 'ps', title: 'Psi — ps' },
  'ѳ': { hint: 't/f', title: 'Fita — t / th / f' },
  'ѵ': { hint: 'i/v', title: 'Ijița — i / v' },
  'џ': { hint: 'ge/gi', title: 'Gea — ge / gi' },
  'ꙗ': { hint: 'ia', title: 'A iotat — ia' },
  'ѥ': { hint: 'ie', title: 'E iotat — ie' },
  '҃': { hint: 'titlo', title: 'Semn Titlo (abreviere / cifră)' },
  '҂': { hint: '×1000', title: 'Semn de mii pentru cifre chirilice' },
  'а': { hint: 'a', title: 'Az — a' },
  'б': { hint: 'b', title: 'Buche — b' },
  'в': { hint: 'v', title: 'Vede — v' },
  'г': { hint: 'g/gh', title: 'Glagol — g / gh (înainte de e, i)' },
  'д': { hint: 'd', title: 'Dobro — d' },
  'е': { hint: 'e', title: 'Est — e / ie' },
  'є': { hint: 'e/ie', title: 'Est (variantă veche) — e / ie' },
  'ж': { hint: 'j', title: 'Juvete — j' },
  'з': { hint: 'z', title: 'Zemlea — z' },
  'и': { hint: 'i', title: 'Ije — i' },
  'к': { hint: 'c/ch', title: 'Caco — c / ch (înainte de e, i)' },
  'л': { hint: 'l', title: 'Liude — l' },
  'м': { hint: 'm', title: 'Mislete — m' },
  'н': { hint: 'n', title: 'Naș — n' },
  'о': { hint: 'o', title: 'On — o' },
  'п': { hint: 'p', title: 'Pocoi — p' },
  'р': { hint: 'r', title: 'Râți — r' },
  'с': { hint: 's', title: 'Slovo — s' },
  'т': { hint: 't', title: 'Tverdo — t' },
  'ф': { hint: 'f', title: 'Fert — f' },
  'х': { hint: 'h', title: 'Her — h' },
  'ц': { hint: 'ț', title: 'Țî — ț' },
  'ч': { hint: 'ce/ci', title: 'Cerv — ce / ci' },
  'ш': { hint: 'ș', title: 'Șa — ș' },
  'щ': { hint: 'șt', title: 'Ștea — șt' },
  'ю': { hint: 'iu', title: 'Iu — iu' },
  'я': { hint: 'ia', title: 'Ia — ia' }
};

export const ROMANIAN_KEYBOARD_KEYS: KeyboardKeyMeta[] = [
  { ch: 'a', hint: 'а', title: 'a → а (Az)' },
  { ch: 'ă', hint: 'ъ', title: 'ă → ъ (Ier mare)', isDiacritic: true },
  { ch: 'â', hint: 'ѫ', title: 'â → ѫ (Ius mare)', isDiacritic: true },
  { ch: 'b', hint: 'б', title: 'b → б (Buche)' },
  { ch: 'c', hint: 'к/ч', title: 'c → к (c/ch) sau ч (ce/ci)' },
  { ch: 'd', hint: 'д', title: 'd → д (Dobro)' },
  { ch: 'e', hint: 'е', title: 'e → е (Est)' },
  { ch: 'f', hint: 'ф', title: 'f → ф (Fert)' },
  { ch: 'g', hint: 'г/џ', title: 'g → г (g/gh) sau џ (ge/gi)' },
  { ch: 'h', hint: 'х', title: 'h → х (Her)' },
  { ch: 'i', hint: 'и/і', title: 'i → и (Ije) sau і (I zecimal)' },
  { ch: 'î', hint: 'ѫ/ꙟ', title: 'î → ѫ (Ius mare) sau ꙟ (în/îm)', isDiacritic: true },
  { ch: 'j', hint: 'ж', title: 'j → ж (Juvete)' },
  { ch: 'k', hint: 'к', title: 'k → к (Caco)' },
  { ch: 'l', hint: 'л', title: 'l → л (Liude)' },
  { ch: 'm', hint: 'м', title: 'm → м (Mislete)' },
  { ch: 'n', hint: 'н', title: 'n → н (Naș)' },
  { ch: 'o', hint: 'о/ѡ', title: 'o → о (On) sau ѡ (Omega)' },
  { ch: 'p', hint: 'п', title: 'p → п (Pocoi)' },
  { ch: 'q', hint: 'к', title: 'q → к (Caco)' },
  { ch: 'r', hint: 'р', title: 'r → р (Râți)' },
  { ch: 's', hint: 'с', title: 's → с (Slovo)' },
  { ch: 'ș', hint: 'ш', title: 'ș → ш (Șa)', isDiacritic: true },
  { ch: 't', hint: 'т', title: 't → т (Tverdo)' },
  { ch: 'ț', hint: 'ц', title: 'ț → ц (Țî)', isDiacritic: true },
  { ch: 'u', hint: 'ꙋ', title: 'u → ꙋ (Uc)' },
  { ch: 'v', hint: 'в', title: 'v → в (Vede)' },
  { ch: 'w', hint: 'в', title: 'w → в (Vede)' },
  { ch: 'x', hint: 'ѯ', title: 'x → ѯ (Csi)' },
  { ch: 'y', hint: 'і', title: 'y → і (I zecimal)' },
  { ch: 'z', hint: 'з', title: 'z → з (Zemlea)' }
];

export const ROMANIAN_DIGRAPH_KEYS: KeyboardKeyMeta[] = [
  { ch: 'ă', hint: 'ъ', title: 'ă → ъ (Ier mare)', isDiacritic: true },
  { ch: 'â', hint: 'ѫ', title: 'â → ѫ (Ius mare)', isDiacritic: true },
  { ch: 'î', hint: 'ѫ/ꙟ', title: 'î → ѫ / ꙟ (în/îm)', isDiacritic: true },
  { ch: 'ș', hint: 'ш', title: 'ș → ш (Șa)', isDiacritic: true },
  { ch: 'ț', hint: 'ц', title: 'ț → ц (Țî)', isDiacritic: true },
  { ch: 'ea', hint: 'ѣ', title: 'ea → ѣ (Iat)' },
  { ch: 'ia', hint: 'я', title: 'ia → я (Ia)' },
  { ch: 'iu', hint: 'ю', title: 'iu → ю (Iu)' },
  { ch: 'șt', hint: 'щ', title: 'șt → щ (Ștea)' },
  { ch: 'ce', hint: 'че', title: 'ce → че' },
  { ch: 'ci', hint: 'чи', title: 'ci → чи' },
  { ch: 'che', hint: 'ке', title: 'che → ке' },
  { ch: 'chi', hint: 'ки', title: 'chi → ки' },
  { ch: 'ge', hint: 'џе', title: 'ge → џе' },
  { ch: 'gi', hint: 'џи', title: 'gi → џи' },
  { ch: 'ghe', hint: 'ге', title: 'ghe → ге' },
  { ch: 'ghi', hint: 'ги', title: 'ghi → ги' },
  { ch: 'în', hint: 'ꙟн', title: 'în → ꙟн (clasic)' },
  { ch: 'îm', hint: 'ꙟм', title: 'îm → ꙟм (clasic)' }
];

export interface ArchivalFact {
  label: string;
  value: string;
}

export interface ArchivalManuscript {
  id: string;
  shelfmark: string;
  title: string;
  period: string;
  adYear?: number;
  amYear?: number;
  cyrillicDate?: string;
  provenance: string;
  description: string;
  url?: string;
}

export interface ArchivalSource {
  id: string;
  title: string;
  authorOrInstitution: string;
  kind: 'Colecție' | 'Catalog' | 'Bază de date';
  description: string;
  url?: string;
  urlLabel?: string;
}

export const BAR_COLLECTION_FACTS: ArchivalFact[] = [
  { label: 'Volum estimat', value: '819 volume (peste 800 codice)' },
  { label: 'Perioadă', value: 'Secolele XI–XIX' },
  { label: 'Rol istoric', value: 'Limbă de cult și de cancelarie domnească' },
  { label: 'Proveniență', value: 'Mănăstiri, colecții domnești și Patriarhie' }
];

export const ARCHIVAL_MANUSCRIPTS: ArchivalManuscript[] = [
  {
    id: 'ms_sl_205',
    shelfmark: 'BAR Ms. sl. 205',
    title: 'Psaltirea (cel mai vechi manuscris slav datat din colecție)',
    period: '1346',
    adYear: 1346,
    amYear: 6854,
    cyrillicDate: '҂ѕѡн҃д',
    provenance: 'Scrisă de Branco Mladenovici, copiată de Ioan Bogoslov la Borici',
    description:
      'Cel mai vechi manuscris slav cu datare precisă păstrat în Biblioteca Academiei Române, realizat în timpul domniei lui Ștefan Dușan. Data bizantină ilustrează folosirea literei omega (ѡ = 800).',
    url: 'https://biblacad.ro/2021/11/08/manuscrise-slave/'
  },
  {
    id: 'ms_sl_22',
    shelfmark: 'BAR Ms. sl. 22',
    title: 'Apostolul Mitropolitului Anastasie Crimca',
    period: '1609',
    adYear: 1609,
    amYear: 7117,
    cyrillicDate: '҂зрз҃і',
    provenance: 'Școala de la Dragomirna — copiat de Dimitrie Belinski',
    description:
      'Manuscris liturgic executat din porunca Mitropolitului Anastasie Crimca, reprezentativ pentru tradiția caligrafică și miniaturistică moldovenească de la începutul secolului al XVII-lea.',
    url: 'https://biblacad.ro/2021/11/08/manuscrise-slave/'
  },
  {
    id: 'orb_coresi',
    shelfmark: 'Fond ORB',
    title: 'Tipăriturile diaconului Coresi și Carte Veche Românească',
    period: 'Sec. XVI–XIX',
    provenance: 'Baza de date specială a Bibliotecii Academiei Române',
    description:
      'Peste 8.300 de unități descrise în fondul de Carte Veche Românească (ORB), incluzând date despre posesori, donatori, ex-libris-uri și însemnări olografe esențiale pentru istoria tiparului chirilic.',
    url: 'https://www.biblacad.ro'
  }
];

export const ARCHIVAL_SOURCES: ArchivalSource[] = [
  {
    id: 'bar_manuscrise_slave',
    title: 'Manuscrise slave — Cabinetul de Manuscrise și Carte Rară',
    authorOrInstitution: 'Biblioteca Academiei Române (Calea Victoriei nr. 125, București)',
    kind: 'Colecție',
    description:
      'Prezentarea oficială a celei mai mari și mai importante colecții de codice manuscrise slavone și slave din România: texte liturgice, Sfinții Părinți, cronici, literatură laică, miniaturi și legături prețioase.',
    url: 'https://biblacad.ro/2021/11/08/manuscrise-slave/',
    urlLabel: 'biblacad.ro'
  },
  {
    id: 'panaitescu_catalog',
    title: 'Manuscrise slave din Biblioteca Academiei RPR',
    authorOrInstitution: 'Petre P. Panaitescu (continuat prin Catalogul manuscriselor slavo-române și slave din BAR)',
    kind: 'Catalog',
    description:
      'Instrumentul bibliografic fundamental pentru identificarea cotelor, datării, provenienței și însemnărilor marginale din fondul de manuscrise slavo-române și slave.'
  },
  {
    id: 'bar_opac_orb',
    title: 'Catalogul online OPAC și baza de date ORB (Carte veche românească)',
    authorOrInstitution: 'Biblioteca Academiei Române',
    kind: 'Bază de date',
    description:
      'Portalul oficial al bibliotecii pentru consultarea cataloagelor, informații despre sălile de lectură (Cabinetul de Manuscrise) și căutarea în baza de date de carte veche românească.',
    url: 'https://www.biblacad.ro',
    urlLabel: 'www.biblacad.ro'
  }
];
