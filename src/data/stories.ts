export type StoryCategory = 'povesti' | 'fabule' | 'amintiri' | 'folclor';

export interface RomanianStory {
  id: string;
  title: string;
  author: string;
  year: string;
  category: StoryCategory;
  editionNote: string;
  readingMinutes: number;
  summary: string;
  text: string;
}

export const STORY_CATEGORIES: Array<{ id: 'toate' | StoryCategory; label: string }> = [
  { id: 'toate', label: 'Toate' },
  { id: 'povesti', label: 'Povești' },
  { id: 'fabule', label: 'Fabule' },
  { id: 'amintiri', label: 'Amintiri' },
  { id: 'folclor', label: 'Folclor' }
];

export const ROMANIAN_STORIES: RomanianStory[] = [
  {
    id: 'ursul-pacalit-de-vulpe',
    title: 'Ursul păcălit de vulpe',
    author: 'Ion Creangă',
    year: '1880',
    category: 'povesti',
    editionNote: 'Repovestire scurtată fidelă (domeniu public)',
    readingMinutes: 2,
    summary:
      'Vulpea cea șireată fură pește din carul unui țăran și îl păcălește pe urs să își bage coada în balta înghețată.',
    text: `Era odată o vulpe vicleană, ca toate vulpile. Ea umblase toată noaptea după hrană și nu găsise nimic.
Deodată, simți miros de pește proaspăt și ieși la marginea drumului. În depărtare se zărea un car cu boi, încărcat cu pește, mânat de un țăran grăbit.

Vulpea se întinse în mijlocul drumului și se prefăcu moartă. Țăranul, bucuros că a găsit o blană frumoasă pentru nevasta lui, o aruncă în car, peste pește.
Cum nu se mai uita nimeni la ea, vulpea începu să arunce peștele din car pe drum. După ce adună o grămadă bună, sări și ea jos și cără tot peștele la vizuină.

Nu trecu mult și sosi și ursul, flămând și posomorât. Văzând atâta pește, o întrebă pe cumătră de unde l-a luat.
— Ia, am fost la baltă, cumătre, i-a răspuns vulpea cu prefăcătorie. Am băgat coada în apă și am stat liniștită până ce s-a prins peștele de ea. Dă-i și dumneata, dacă vrei să mănânci pește bun!

Ursul, credul din fire, se duse repede la iaz, își vârî coada în apă și rămase nemișcat toată noaptea. Peste noapte se lăsă un ger cumplit, iar balta îngheță bocnă, prinzându-i coada ca într-un clește.
Spre dimineață, văzând că nu poate scoate coada, ursul smuci din toate puterile și rămase fără ea.

Supărat nevoie mare, plecă să o caute pe vulpe, dar șireata se ascunsese adânc într-o scorbură și îl râdea pe înfundate. Și de atunci, spune povestea, a rămas ursul fără coadă.`
  },
  {
    id: 'punguta-cu-doi-bani',
    title: 'Punguța cu doi bani',
    author: 'Ion Creangă',
    year: '1875',
    category: 'povesti',
    editionNote: 'Repovestire scurtată fidelă (domeniu public)',
    readingMinutes: 2,
    summary:
      'Un cocoș năzdrăvan găsește o punguță cu doi bani și pornește pe urmele boierului lacom care i-o răpește.',
    text: `Era odată o babă și un moșneag. Baba avea o găină, iar moșneagul avea un cocoș. Găina babei oua în fiecare zi câte două ouă și baba se lăfăia cu ele, fără să îi dea măcar unul moșneagului.
Supărat, moșneagul îl certă pe cocoș și îl trimise de acasă să își caute singur hrana.

Mersul lui nu fu în zadar, căci în praful drumului găsi o punguță cu doi bani. Mândru nevoie mare, porni înapoi spre casa stăpânului.
Pe drum îl întâlni o trăsură boierească. Boierul văzu punguța în ciocul cocoșului și îi porunci vizitiului să i-o ia.

Cocoșul nu se lăsă păgubaș și se luă după trăsură, cântând cât îl ținea gura:
— Cucurigu! Boieri mari, dați punguța cu doi bani!

Ajungând la curtea boierească, boierul porunci să îl arunce în fântână, apoi în cuptor, apoi într-o cireadă de vaci. Dar cocoșul înghiți apa, stinse focul, strânse cireada în pântece și, până la urmă, primi și punguța și o mulțime de galbeni.
Întors acasă la moșneag, îi dădu toate bogățiile, făcând din el cel mai vrednic gospodar din sat.

Văzând minunea, baba încercă să își bată găina ca să îi aducă și ei bani. Găina aduse doar două mărgele de sticlă, iar moșneagul și cocoșul lui trăiră mult timp liniștiți și îndestulați.`
  },
  {
    id: 'capra-cu-trei-iezi',
    title: 'Capra cu trei iezi',
    author: 'Ion Creangă',
    year: '1875',
    category: 'povesti',
    editionNote: 'Repovestire scurtată fidelă (domeniu public)',
    readingMinutes: 2,
    summary:
      'Povestea clasică despre ascultare și înțelepciune, în care mezinul cel cuminte scapă din primejdia lupului.',
    text: `Era odată o capră care avea trei iezi. Iedul cel mare și cu cel mijlociu erau cam obraznici, dar cel mic era cuminte și ascultător.
Într-o zi, capra se pregăti să plece în pădure după hrană și le spuse copiilor să încuie bine ușa.

— Dragii mamei, să nu deschideți nimănui până nu veți auzi glasul meu! Când mă întorc, am să vă cânt așa:
Trei iezi cucuieți, ușa mamei descuieți! Că mama v-aduce vouă frunze-n buze, lapte-n țâțe, drob de sare în spinare.

Lupul, care asculta ascuns după perete, așteptă să plece capra și își subție glasul ca să îi păcălească pe iezi. Cei doi frați mai mari nu se gândiră de două ori și deschiseră ușa, dar iedul cel mic se ascunse iute în horn.
Așa scăpă mezinul cu viață și îi povesti mamei întreaga întâmplare când aceasta se întoarse.

Capra nu stătu mult pe gânduri și puse la cale un plan chibzuit. Pregăti un ospăț de pomină și îl pofti pe lup la masă, așezându-l pe un scaun de ceară deasupra unei gropi cu jar.
Astfel, vicleșugul lupului își găsi răsplata, iar capra și iedul ei cel cuminte trăiră în pace mai departe.`
  },
  {
    id: 'prostia-omeneasca',
    title: 'Prostia omenească',
    author: 'Ion Creangă',
    year: '1874',
    category: 'povesti',
    editionNote: 'Repovestire scurtată fidelă (domeniu public)',
    readingMinutes: 2,
    summary:
      'Un om pleacă în lume să vadă dacă mai există oameni mai nechibzuiți decât soția și soacra lui.',
    text: `Un om gospodar trăia liniștit într-un sat, cu nevasta și cu soacra lui, până într-o zi când văzu un drob de sare uitat pe horn.
Soția și soacra începură să plângă în hohote, temându-se că drobul ar putea cădea în leagănul copilului.

Văzând o asemenea spaimă pentru un lucru atât de simplu, omul luă drobul de pe horn, îl puse jos și zise:
— Mă duc prin lume. Dacă voi găsi oameni mai proști decât voi, mă întorc acasă; iar dacă nu, nu mă mai întorc!

Merse el cât merse și întâlni un om care încerca să prindă soarele într-o căruță cu obloanele deschise, ca să îl ducă în casă, fiindcă nu avea ferestre. Omul îi arătă cum să facă o fereastră în perete și merse mai departe.
Într-un alt loc, văzu un gospodar care arunca nuci cu furca în pod, mirându-se că nu stau în fân. Îi arătă și acestuia o baniță de lemn cu care să le care ușor.

Dându-și seama că prostia se găsește pe toate drumurile, călătorul se întoarse împăcat la casa lui. De atunci nu s-a mai supărat pe ai săi, știind că bunăvoința și răbdarea fac viața mai ușoară.`
  },
  {
    id: 'la-cirese',
    title: 'La cireșe (Amintiri din copilărie)',
    author: 'Ion Creangă',
    year: '1881',
    category: 'amintiri',
    editionNote: 'Repovestire scurtată fidelă (domeniu public)',
    readingMinutes: 2,
    summary:
      'Una dintre cele mai vesele pățanii ale lui Nică din Humulești, plecat la furat de cireșe la mătușa Mărioara.',
    text: `Într-o zi senină de vară, pe când eram copil în Humulești, mi se făcu un dor grozav de cireșele mătușii Mărioara.
Am trecut pe la casa ei cu gândul să îl iau pe vărul Ion la scăldat. Când am văzut însă că mătușa nu este acasă, mi-am schimbat repede planul.

M-am furișat în livadă și m-am urcat sprinten într-un cireș bogat, cu crengile pline de fructe roșii și dulci. Începusem deja să îmi umplu sânul, când se auzi glasul ascuțit al mătușii:
— Stai, măi băiete, că îți arăt eu cireșe!

Am sărit cât am putut de repede din pom și am luat-o la sănătoasa prin cânepa înaltă din grădină. Mătușa Mărioara fugea după mine cu o prăjină lungă, strigând în gura mare.
Din goană și din sperietură, am culcat la pământ toată cânepa, până ce am reușit să sar gardul și să ajung acasă cu sufletul la gură.

Seara, a venit mătușa la tata să ceară socoteală pentru stricăciune. Atunci am primit o chelfăneală zdravănă și am învățat că fructele din livada altuia sunt întotdeauna mai amare la urmă.`
  },
  {
    id: 'cainele-si-catelul',
    title: 'Câinele și cățelul',
    author: 'Grigore Alexandrescu',
    year: '1842',
    category: 'fabule',
    editionNote: 'Fabulă clasică (fragmente celebre, domeniu public)',
    readingMinutes: 1,
    summary:
      'Celebra fabulă în versuri despre fățărnicie și despre diferența dintre vorbe frumoase și fapte.',
    text: `Cât îmi sunt de urâte unele dobitoace,
Cum lupii, urșii, leii și alte câteva,
Care cred despre sine că prețuiesc ceva!
De se trag din neam mare, asta e o-ntâmplare,
Și eu poate sunt nobil, dar s-o arăt nu-mi place.

Așa vorbea deunăzi cu un bou oarecare
Samson, dulău de curte, ce lătra foarte tare.
Cățelul Samurache, ce ședea la o parte
Ca un simplu privitor,
Auzind vorba lor,
Și că nu au mândrie, nici caprice deșarte,
S-apropie îndată să-și arate iubirea.

— Gândirea voastră, zise, îmi pare minunată,
Și simțământul vostru îl prețuiesc, frați mei!
— Noi, frații tăi? răspunse Samson plin de mânie.
Noi, frații tăi, potaie! O să-ți dăm o bătaie
Să ne ții minte! Cunoști cine suntem noi?

Iar Samurache plecă cu coada între picioare.
Adevărul acesta ne privește și pe noi:
Noi vrem egalitate, dar nu pentru căței.`
  },
  {
    id: 'boul-si-vitelul',
    title: 'Boul și vițelul',
    author: 'Grigore Alexandrescu',
    year: '1842',
    category: 'fabule',
    editionNote: 'Fabulă clasică (repovestire în versuri scurte, domeniu public)',
    readingMinutes: 1,
    summary:
      'O fabulă plină de umor despre cum își uită unii prietenii îndată ce ajung într-o funcție mare.',
    text: `Un bou ca toți boii, puțin la simțire,
În zilele noastre de soartă-ajutat,
Și decât toți frații mai cu osebire,
Dobândi-n cireadă un post însemnat.

Un vițel, din neamul lui, auzind de veste,
Se duse îndată să-i ceară ajutor,
Crezând că unchiu-său nu l-a dat uitării.
Bătu la poartă vesel și intră în curte.

Dar boul, mândru nevoie mare, nu voi să-l recunoască:
— Nu știu ce tot spui, dragă! Eu nu am rude printre viței!
Nici unchii mei nu erau așa de mici și neînsemnați.

Slugile îl dădură afară pe bietul vițel,
Care înțelese pe dată o învățătură veche:
Cine se înalță prea repede și își uită începutul
Rămâne singur atunci când îi vine rândul să coboare.`
  },
  {
    id: 'sarea-in-bucate',
    title: 'Sarea în bucate',
    author: 'Petre Ispirescu',
    year: '1882',
    category: 'folclor',
    editionNote: 'Repovestire scurtată fidelă (domeniu public)',
    readingMinutes: 2,
    summary:
      'Fata cea mică a împăratului dovedește prin înțelepciune că iubirea ei sinceră este la fel de trebuincioasă ca sarea.',
    text: `A fost odată un împărat care avea trei fete. Într-o zi, dornic să afle cât de mult îl iubesc, le chemă înaintea lui și le întrebă pe rând.
Fata cea mare spuse că îl iubește ca mierea. Cea mijlocie zise că îl iubește ca zahărul.
Când îi veni rândul fetei celei mici, ea răspunse simplu și curat:
— Tată, eu te iubesc ca sarea în bucate!

Împăratul se mânie nespus, crezând că fiica lui își bate joc de el, și o alungă de la curte. Fata plecă cu inima grea și ajunse, după multă cale, la curtea altui împărat, unde se angajă ca ajutoare la bucătărie.
Prin hărnicia și blândețea ei, câștigă dragostea tuturor, iar feciorul împăratului se îndrăgosti de ea și o ceru de soție.

La ospățul de nuntă fu poftit și împăratul ei cel vechi, fără să știe cine este mireasa. Fata pregăti bucate alese, dar puse ca în farfuria tatălui ei să nu se afle niciun fir de sare.
Mâncând, împăratul se întristă și nu putu înghiți nimic din bucatele fără gust. Atunci mireasa își descoperi chipul și îi aminti vorbele ei de odinioară.
Împăratul își îmbrățișă fata cu lacrimi în ochi, cerându-și iertare că nu prețuise la timp adevărul.`
  }
];
