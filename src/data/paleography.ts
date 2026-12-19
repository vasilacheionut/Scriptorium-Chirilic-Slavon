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
    id: 'matei_ro',
    label: 'Matei 4:17–18 (Română)',
    sourceInfo: 'Evanghelia după Matei 4:17–18 — Biblia Sinodală (ediția BOR)',
    direction: 'lat2cyr',
    text: 'De atunci a început Iisus să propovăduiască și să spună: Pocăiți-vă, căci s-a apropiat împărăția cerurilor. Pe când umbla pe lângă Marea Galileii, a văzut pe doi frați, pe Simon ce se numește Petru și pe Andrei, fratele lui, care aruncau mreaja în mare, căci erau pescari.'
  },
  {
    id: 'matei_sl',
    label: 'Matei 4:17–18 (Slavonă)',
    sourceInfo: 'Evanghelia după Matei 4:17–18 — slavonă bisericească (cu semne titlo și abrevieri)',
    direction: 'cyr2lat',
    decodeMode: 'slavonic',
    text: 'Ѿтолѣ начатъ іи҃съ проповѣдати и глаголати: покайтесѧ, приближисѧ бо цр҃ство нб҃сное. Ходѧ же при мори галілейстѣмъ, видѣ два брата, сімона глаголемаго петра, и андреа брата єгѡ, вметающа мрежи въ море: бѣста бо рыбарѧ.'
  },
  {
    id: 'neacsu',
    label: 'Scrisoarea lui Neacșu (1521)',
    sourceInfo: 'Câmpulung (Dlăgopole), 29–30 iunie 1521 · Anul ҂зк҃ѳ (7029)',
    direction: 'lat2cyr',
    text: 'Mudromu i plemenitomu, i cistitomu i bogom darovanomu jupan Hanăș Bengner ot Brașov mnogo zdravie ot Neacșul ot Dlăgopole. I pak dau știre domniiatale za lucrul turcilor, cum am auzit eu că împăratul au ieșit den Sofiia, și aimintrea nu e, și se-au dus în sus pre Dunăre.'
  },
  {
    id: 'tatal_nostru',
    label: 'Tatăl Nostru',
    sourceInfo: 'Rugăciunea domnească — textul liturgic oficial (BOR)',
    direction: 'lat2cyr',
    text: 'Tatăl nostru, Care ești în ceruri, sfințească-Se numele Tău, vie împărăția Ta, fie voia Ta, precum în cer, așa și pe pământ. Pâinea noastră cea de toate zilele dă-ne-o nouă astăzi și ne iartă nouă greșelile noastre, precum și noi iertăm greșiților noștri. Și nu ne duce pe noi în ispită, ci ne izbăvește de cel rău.'
  },
  {
    id: 'coresi',
    label: 'Coresi (1561)',
    sourceInfo: 'Diaconul Coresi — Epilogul Tetraevanghelului (Brașov, 1561 · ҂зѯ҃ѳ)',
    direction: 'cyr2lat',
    decodeMode: 'romanian',
    text: 'Кꙋ врѣрѣ татълꙋи ши кꙋ ажꙋторюл фіюлꙋи ши кꙋ сфѫршитꙋл дх҃ꙋлꙋи сф҃нт, ам скрис ачѣсте сфѣнте кърци де ꙟнвъцътꙋръ съ фіе попилор рꙋмѫнещи съ ꙟнцѣлѣгъ, съ ꙟнвѣце рꙋмѫніи чине-с крещини.'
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

export const SPECIAL_KEYBOARD_CHARS = [
  'ѣ', 'ѧ', 'ѫ', 'ꙟ', 'ꙋ', 'ѹ', 'ѡ', 'ѿ', 'і', 'ъ', 'ь', 'ѕ', 'ѯ', 'ѱ', 'ѳ', 'ѵ', 'џ', 'ꙗ', 'ѥ', '҃', '҂'
];

export const BASE_KEYBOARD_CHARS = [
  'а', 'б', 'в', 'г', 'д', 'е', 'є', 'ж', 'з', 'и', 'к', 'л', 'м', 'н', 'о', 'п', 'р', 'с', 'т', 'ф', 'х', 'ц', 'ч', 'ш', 'щ', 'ю', 'я'
];
