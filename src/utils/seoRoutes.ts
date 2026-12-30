export interface SeoRouteMeta {
  view: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  highlights?: string[];
  noindex?: boolean;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export const CANONICAL_ORIGIN = 'https://www.lupanulla.co.tz';

export const SEO_ROUTES: Record<string, SeoRouteMeta> = {
  portal: {
    view: 'portal',
    path: '/',
    title: 'Lupanulla Elimu Hub | Kitovu cha Elimu Tanzania',
    description:
      'Jukwaa la kidijitali Tanzania linalounganisha mtaala mzima wa elimu — notisi za shule, mitihani ya NECTA na past papers, vitabu vya TIE, matokeo, machaguzi ya TAMISEMI na scholarships.',
    h1: 'Lupanulla Elimu Hub — Kitovu cha Elimu Tanzania',
    intro:
      'Pata bure notisi zilizothibitishwa kwa mtaala wa Tanzania (TIE), mitihani ya zamani ya NECTA (PSLE, FTNA, CSEE, ACSEE), Mock na Pre-NECTA, miongozo ya walimu, matokeo, machaguzi na ufadhili wa masomo.',
    highlights: [
      'Notisi za masomo kwa Shule za Awali, Msingi, Sekondari O-Level na A-Level',
      'Past papers za NECTA, Regional Mock & Pre-NECTA pamoja na majibu (Marking Schemes)',
      'Jukwaa la Walimu (Lesson Plans, Schemes of Work & Academic Reports)',
      'Kanzidata ya tovuti 240+ za Scholarships duniani kwa Watanzania',
    ],
    changefreq: 'daily',
    priority: '1.0',
  },
  mitihani: {
    view: 'mitihani',
    path: '/mitihani',
    title: 'Mitihani ya NECTA & Past Papers | Lupanulla Elimu Hub',
    description:
      'Pakua bure mitihani ya zamani ya NECTA (PSLE, FTNA, CSEE, ACSEE), Mock za Mikoa, Pre-NECTA na majibu yake kwa masomo yote Tanzania.',
    h1: 'Mitihani ya NECTA & Past Papers (PSLE, FTNA, CSEE, ACSEE)',
    intro:
      'Mkusanyiko kamili wa mitihani ya taifa ya NECTA, mitihani ya Mock ya mikoa na kanda, Pre-NECTA, majaribio ya mtandaoni na majibu (Marking Schemes) kwa Shule za Msingi na Sekondari Tanzania.',
    highlights: [
      'Mitihani ya Kidato cha Pili (FTNA), Kidato cha Nne (CSEE) na Kidato cha Sita (ACSEE)',
      'Mitihani ya Darasa la Saba (PSLE) na Darasa la Nne (SFNA)',
      'Fanya mitihani ya majaribio mtandaoni na kipima muda (Exam Timer)',
    ],
    changefreq: 'daily',
    priority: '0.95',
  },
  library: {
    view: 'library',
    path: '/library',
    title: 'Maktaba ya PDF, Vitabu & Notisi za Masomo | Lupanulla Elimu Hub',
    description:
      'Maktaba ya kidijitali yenye notisi, vitabu vya TIE na mitihani ya PDF iliyothibitishwa kwa ngazi zote za elimu Tanzania.',
    h1: 'Maktaba ya PDF, Vitabu & Notisi za Masomo',
    intro:
      'Tafuta, soma moja kwa moja au pakua bure vitabu, notisi za masomo, miongozo ya maabara, mipango ya kazi na mitihani ya PDF kwa ngazi zote kuanzia Awali hadi Vyuo Vikuu.',
    highlights: [
      'Chuja kwa somo, kidato/darasa, mwaka na aina ya rasilimali',
      'Soma nyaraka za PDF moja kwa moja kwenye kivinjari bila malipo',
    ],
    changefreq: 'daily',
    priority: '0.95',
  },
  resources: {
    view: 'resources',
    path: '/resources',
    title: 'Vyanzo na Nyenzo za Kujifunzia | Lupanulla Elimu Hub',
    description:
      'Vyanzo bora vya elimu, majarida, viungo vya taasisi rasmi (TIE, NECTA, TCU, HESLB) na zana za kujisomea kwa wanafunzi Tanzania.',
    h1: 'Vyanzo na Nyenzo za Kujifunzia Tanzania',
    intro:
      'Fikia vyanzo rasmi vya elimu, maktaba za kimataifa, na zana muhimu zilizochaguliwa kwa ajili ya wanafunzi wa msingi, sekondari, vyuo vya ufundi na vyuo vikuu.',
    changefreq: 'daily',
    priority: '0.9',
  },
  scholarships: {
    view: 'scholarships',
    path: '/scholarships',
    title: 'Tovuti 240+ za Scholarships Duniani kwa Watanzania | Lupanulla Elimu Hub',
    description:
      'Kanzidata ya tovuti 240+ za ufadhili wa masomo (scholarships) duniani kote kwa wanafunzi, walimu na watafiti wa Tanzania — Sekondari, Shahada ya Kwanza, Uzamili na PhD.',
    h1: 'Tovuti 240+ za Scholarships Duniani kwa Watanzania',
    intro:
      'Orodha pana ya fursa za ufadhili wa masomo (Fully Funded Scholarships) nchini Tanzania, Afrika, Ulaya, Uingereza, Marekani, Canada, Asia na Australia.',
    changefreq: 'weekly',
    priority: '0.9',
  },
  masomo: {
    view: 'masomo',
    path: '/masomo',
    title: 'Masomo & Notisi za Mtaala wa Tanzania | Lupanulla Elimu Hub',
    description:
      'Notisi za masomo yote ya Msingi, O-Level na A-Level (Physics, Chemistry, Biology, Mathematics, Kiswahili, English, Geography, History, Civics) na vidokezo vya NECTA.',
    h1: 'Masomo & Notisi za Mtaala wa Tanzania (TIE)',
    intro:
      'Soma muhtasari wa mada, kadi za marudio (Flashcards), maswali ya mazoezi na vidokezo vya kufaulu mitihani ya NECTA kwa masomo yote ya msingi na sekondari.',
    changefreq: 'weekly',
    priority: '0.85',
  },
  'mwalimu-hub': {
    view: 'mwalimu-hub',
    path: '/mwalimu-hub',
    title: 'Jukwaa la Walimu (Lesson Plans & Schemes of Work) | Lupanulla Elimu Hub',
    description:
      'Pakua Lesson Plans, Schemes of Work, miongozo ya ufundishaji na zana za tathmini kwa walimu wa shule za msingi na sekondari Tanzania.',
    h1: 'Jukwaa la Walimu — Lesson Plans & Schemes of Work',
    intro:
      'Kituo maalum kwa walimu wa Tanzania kupata mipango ya kazi (Schemes of Work), maandalio ya masomo (Lesson Plans), ripoti za taaluma na nyenzo za ufundishaji.',
    changefreq: 'weekly',
    priority: '0.85',
  },
  matangazo: {
    view: 'matangazo',
    path: '/matangazo',
    title: 'Shule 50 Bora Kitaifa FTNA 2026 & Habari za Elimu | Lupanulla Elimu Hub',
    description:
      'Uchambuzi wa kina wa shule 50 bora kitaifa matokeo ya Kidato cha Pili (FTNA 2026) NECTA: Top 10, Top 50, GPA rasmi, shule za serikali na matangazo ya elimu Tanzania.',
    h1: 'Habari za Elimu & Uchambuzi wa Shule 50 Bora FTNA 2026',
    intro:
      'Soma uchambuzi uliothibitishwa wa matokeo ya Kidato cha Pili (FTNA) 2026 — Top 10 hadi Top 50, GPA rasmi kutoka NECTA, mchango wa shule za serikali (Kibaha, Ilboru, Mzumbe, Msalato, Kilakala) pamoja na matangazo ya NECTA, TAMISEMI, TCU na HESLB.',
    highlights: [
      'Shule #1 Kitaifa FTNA 2026: St. Francis Girls\' (S0239, Mbeya) — GPA 1.0435',
      'Mikoa kinara kwenye Top 50: Dar es Salaam (10) na Pwani (10)',
      'Shule 5 za Serikali kwenye Top 50: Kibaha (#25), Ilboru (#34), Mzumbe (#35), Msalato (#41) na Kilakala (#45)',
    ],
    changefreq: 'daily',
    priority: '0.9',
  },
  results: {
    view: 'results',
    path: '/results',
    title: 'Matokeo NECTA 2026 (SFNA, FTNA, CSEE) | Lupanulla Elimu Hub',
    description:
      'Angalia matokeo NECTA 2026 Tanzania: Darasa la Nne (SFNA), Kidato cha Pili (FTNA), na Kidato cha Nne (CSEE) — link rasmi za matokeo.necta.go.tz na www.necta.go.tz.',
    h1: 'Matokeo NECTA 2026 Tanzania — SFNA, FTNA, PSLE, CSEE & ACSEE',
    intro:
      'Kituo cha mwongozo na viungo rasmi vya kuangalia matokeo ya NECTA 2026 kupitia matokeo.necta.go.tz na www.necta.go.tz — Darasa la Nne (SFNA), Kidato cha Pili (FTNA), Kidato cha Nne (CSEE), PSLE na ACSEE.',
    highlights: [
      'Matokeo ya Kidato cha Pili 2026 (FTNA) — Form Two Results mikoa yote Tanzania',
      'Matokeo ya Darasa la Nne 2026 (SFNA) — Standard Four National Assessment',
      'Matokeo ya Kidato cha Nne 2026/2027 (CSEE) — Ratiba na jinsi ya kuangalia',
      'Link rasmi za matokeo.necta.go.tz na Kikokotoo cha Division ya NECTA',
    ],
    changefreq: 'daily',
    priority: '0.95',
  },
  'matokeo-kidato-cha-pili-2026': {
    view: 'matokeo-kidato-cha-pili-2026',
    path: '/matokeo-kidato-cha-pili-2026',
    title: 'Matokeo ya Kidato cha Pili 2026 (FTNA) | Lupanulla Elimu Hub',
    description:
      'Angalia matokeo ya Kidato cha Pili 2026/2027 (NECTA FTNA Results 2026) kwa mikoa yote Tanzania na jinsi ya kuyaangalia kupitia matokeo.necta.go.tz.',
    h1: 'Matokeo ya Kidato cha Pili 2026 (FTNA) — Form Two Results',
    intro:
      'Mwongozo kamili na link rasmi za matokeo ya Kidato cha Pili 2026 (Form Two National Assessment 2026 results) kwa shule zote na mikoa yote Tanzania kupitia matokeo.necta.go.tz.',
    highlights: [
      'Tangazo rasmi la NECTA: 23 Desemba 2026, saa 5:00 asubuhi (Prof. Said A. Mohamed)',
      'Jinsi ya kuangalia matokeo ya Kidato cha Pili 2026 kwa simu au kompyuta',
      'Matokeo ya Form Two 2026 mikoa yote ya Tanzania Bara na Zanzibar',
    ],
    changefreq: 'daily',
    priority: '0.95',
  },
  'matokeo-darasa-la-nne-2026': {
    view: 'matokeo-darasa-la-nne-2026',
    path: '/matokeo-darasa-la-nne-2026',
    title: 'Matokeo ya Darasa la Nne 2026 (SFNA) | Lupanulla Elimu Hub',
    description:
      'Pata matokeo ya Darasa la Nne 2026/2027 (NECTA SFNA Results 2026) — Standard Four National Assessment kupitia link rasmi matokeo.necta.go.tz.',
    h1: 'Matokeo ya Darasa la Nne 2026 (SFNA) — Standard Four Results',
    intro:
      'Angalia matokeo ya upimaji wa kitaifa Darasa la Nne 2026 (Standard Four National Assessment 2026 results) kwa mikoa, halmashauri na shule zote za msingi Tanzania.',
    highlights: [
      'Tangazo rasmi la NECTA: 23 Desemba 2026, saa 5:00 asubuhi (YouTube Necta online)',
      'Link rasmi ya matokeo.necta.go.tz na www.necta.go.tz kwa shule zote',
      'Viwango vya alama vya SFNA (A–E) na mwongozo kwa wazazi na walimu',
    ],
    changefreq: 'daily',
    priority: '0.95',
  },
  'matokeo-kidato-cha-nne-2026': {
    view: 'matokeo-kidato-cha-nne-2026',
    path: '/matokeo-kidato-cha-nne-2026',
    title: 'Matokeo ya Kidato cha Nne 2026 (CSEE) | Lupanulla Elimu Hub',
    description:
      'Jua matokeo ya Kidato cha Nne 2026/2027 (NECTA CSEE Results 2026) yanatoka lini na jinsi ya kuyaangalia kupitia matokeo.necta.go.tz na www.necta.go.tz.',
    h1: 'Matokeo ya Kidato cha Nne 2026 (CSEE) — Form Four Results',
    intro:
      'Taarifa sahihi kuhusu matokeo ya Kidato cha Nne 2026/2027 yanatoka lini, link rasmi ya matokeo.necta.go.tz na www.necta.go.tz, pamoja na mgawanyo wa Division I–IV na 0.',
    highlights: [
      'Jibu la swali: Matokeo ya Kidato cha Nne 2026 yanatoka lini?',
      'Mwongozo kwa watahiniwa wa shule (Sxxxx) na wa kujitegemea (Pxxxx)',
      'Kikokotoo cha Division ya NECTA (CSEE) na mwongozo wa Combinations za A-Level',
    ],
    changefreq: 'daily',
    priority: '0.95',
  },
  selections: {
    view: 'selections',
    path: '/selections',
    title: 'Machaguzi ya Kidato cha 1, 5 & Vyuo (TAMISEMI & TCU) | Lupanulla Elimu Hub',
    description:
      'Taarifa za selection za Kidato cha Kwanza na Kidato cha Tano (TAMISEMI), udahili wa TCU, NACTVET na mikopo ya HESLB Tanzania.',
    h1: 'Machaguzi ya Kidato cha 1, 5 & Udahili wa Vyuo',
    intro:
      'Fuatilia majina ya wanafunzi waliochaguliwa kujiunga na Kidato cha Kwanza, Kidato cha Tano, vyuo vya ufundi (NACTVET) na vyuo vikuu (TCU) Tanzania.',
    changefreq: 'weekly',
    priority: '0.8',
  },
  kamusi: {
    view: 'kamusi',
    path: '/kamusi',
    title: 'Kamusi ya Masomo (Kiswahili & Kiingereza) | Lupanulla Elimu Hub',
    description:
      'Kamusi ya kitaaluma yenye maelfu ya istilahi na maana za maneno ya Kiswahili na Kiingereza katika sayansi, hisabati, biashara na sanaa.',
    h1: 'Kamusi ya Masomo (Kiswahili & Kiingereza)',
    intro:
      'Tafuta tafsiri na ufafanuzi wa maneno na istilahi za masomo ya sayansi, biashara, lugha na sanaa kwa Kiswahili na Kiingereza.',
    changefreq: 'monthly',
    priority: '0.8',
  },
  videos: {
    view: 'videos',
    path: '/videos',
    title: 'Video za Mafunzo ya Masomo | Lupanulla Elimu Hub',
    description:
      'Tazama vipindi vya mafunzo kwa njia ya video kwa masomo ya Hisabati, Fizikia, Kemia, Biolojia, Kiingereza na Kiswahili.',
    h1: 'Video za Mafunzo ya Masomo',
    intro:
      'Jifunze mada mbalimbali za mtaala wa Tanzania kupitia masomo ya video yaliyopangwa kwa somo na kidato.',
    changefreq: 'weekly',
    priority: '0.75',
  },
  combinations: {
    view: 'combinations',
    path: '/combinations',
    title: 'Mwongozo wa Combinations za A-Level (PCM, PCB, EGM, HGL, HKL) | Lupanulla Elimu Hub',
    description:
      'Chagua combination sahihi ya Kidato cha Tano na Sita (PCM, PCB, PGM, EGM, ECA, HGL, HKL, HGK) na kozi za vyuo vikuu zinazolingana Tanzania.',
    h1: 'Mwongozo wa Combinations za A-Level & Taaluma',
    intro:
      'Linganisha tahasusi za Kidato cha Tano (Science, Business & Arts combinations), vigezo vya ufaulu na kozi za chuo kikuu zinazokufaa.',
    changefreq: 'monthly',
    priority: '0.75',
  },
  mikoa: {
    view: 'mikoa',
    path: '/mikoa',
    title: 'Shule na Rasilimali za Mikoa Yote ya Tanzania | Lupanulla Elimu Hub',
    description:
      'Pata mitihani ya Mock ya mikoa na taarifa za shule za sekondari katika mikoa yote 26 ya Tanzania Bara na Zanzibar.',
    h1: 'Mitihani na Rasilimali kwa Mikoa ya Tanzania',
    intro:
      'Vinjari mitihani ya Mock na rasilimali za kitaaluma zilizopangwa kulingana na mikoa ya Tanzania.',
    changefreq: 'monthly',
    priority: '0.75',
  },
  calculator: {
    view: 'calculator',
    path: '/calculator',
    title: 'Kikokotoo cha Division ya NECTA & University GPA | Lupanulla Elimu Hub',
    description:
      'Kokotoa pointi na Division ya NECTA (O-Level & A-Level) pamoja na GPA ya chuo kikuu kwa haraka na usahihi.',
    h1: 'Kikokotoo cha Division (NECTA) & GPA ya Chuo',
    intro:
      'Ingiza alama zako za masomo kukokotoa pointi za NECTA (Division I–IV / 0) kwa O-Level na A-Level au GPA ya chuo kikuu.',
    changefreq: 'monthly',
    priority: '0.7',
  },
  timetable: {
    view: 'timetable',
    path: '/timetable',
    title: 'Mtengenezaji wa Ratiba ya Masomo (Study Timetable Generator) | Lupanulla Elimu Hub',
    description:
      'Tengeneza ratiba bora ya kujisomea binafsi kwa wiki kulingana na masomo yako na muda wako.',
    h1: 'Mtengenezaji wa Ratiba ya Kujisomea',
    intro:
      'Panga muda wako wa marudio ya masomo na maandalizi ya mitihani kwa kutumia ratiba maalum inayopakuliwa.',
    changefreq: 'monthly',
    priority: '0.7',
  },
  fisimaji: {
    view: 'fisimaji',
    path: '/fisimaji',
    title: 'Lupanulla AI — Msaidizi wa Masomo Tanzania | Lupanulla Elimu Hub',
    description:
      'Uliza maswali ya Hisabati, Fizikia, Kemia, Biolojia, Kiswahili na Kiingereza na upate maelezo ya hatua kwa hatua kutoka kwa mwalimu wa AI.',
    h1: 'Lupanulla AI — Msaidizi wa Masomo Tanzania',
    intro:
      'Pata ufafanuzi wa haraka wa mada ngumu, mifano ya maswali ya NECTA na msaada wa mazoezi kwa Kiswahili au Kiingereza.',
    changefreq: 'monthly',
    priority: '0.7',
  },
  ajira: {
    view: 'ajira',
    path: '/ajira',
    title: 'Nafasi za Kazi za Ualimu & Elimu Tanzania | Lupanulla Elimu Hub',
    description:
      'Tafuta ajira mpya za walimu wa sekondari, msingi na wakufunzi wa vyuo katika shule na taasisi za elimu Tanzania.',
    h1: 'Nafasi za Kazi za Ualimu & Sekta ya Elimu Tanzania',
    intro:
      'Orodha ya nafasi za ajira za walimu, wakufunzi na wafanyakazi wa sekta ya elimu zinazopatikana kote Tanzania.',
    changefreq: 'weekly',
    priority: '0.75',
  },
  duka: {
    view: 'duka',
    path: '/duka',
    title: 'Duka la Vitabu & Vifaa vya Shule | Lupanulla Elimu Hub',
    description:
      'Agiza vitabu vya rejea, moduli za marudio na nyenzo za kitaaluma kwa wanafunzi na walimu Tanzania.',
    h1: 'Duka la Vitabu & Nyenzo za Kitaaluma',
    intro:
      'Vitabu na machapisho maalum ya kujisomea yaliyoandaliwa kwa ajili ya wanafunzi na walimu wa Tanzania.',
    changefreq: 'weekly',
    priority: '0.7',
  },
  about: {
    view: 'about',
    path: '/about',
    title: 'About Us | Lupanulla Elimu Hub',
    description:
      'Learn about Lupanulla Elimu Hub (Lupanulla Foundation), our mission to expand digital access to Tanzanian educational resources, and how we support students and teachers.',
    h1: 'About Lupanulla Elimu Hub',
    intro:
      'Lupanulla Elimu Hub ni jukwaa la kielimu linalolenga kurahisisha upatikanaji wa notisi, mitihani ya NECTA na zana za kisasa za kujifunzia kwa wanafunzi na walimu wote Tanzania.',
    changefreq: 'monthly',
    priority: '0.6',
  },
  contact: {
    view: 'contact',
    path: '/contact',
    title: 'Contact Us | Lupanulla Elimu Hub',
    description:
      'Contact Lupanulla Elimu Hub for general inquiries, copyright or DMCA takedown requests, educational partnerships, and technical support.',
    h1: 'Contact Lupanulla Elimu Hub',
    intro:
      'Wasiliana na timu ya Lupanulla Elimu Hub kwa maswali ya jumla, maombi ya ushirikiano wa kielimu, msaada wa kiufundi au taarifa za hakimiliki (DMCA).',
    changefreq: 'monthly',
    priority: '0.6',
  },
  'privacy-policy': {
    view: 'privacy-policy',
    path: '/privacy-policy',
    title: 'Privacy Policy | Lupanulla Elimu Hub',
    description:
      'Read Lupanulla Elimu Hub Privacy Policy covering cookies, log files, third-party advertising networks (Monetag & Google AdSense), and user privacy rights.',
    h1: 'Privacy Policy',
    intro:
      'Sera ya faragha ya Lupanulla Elimu Hub inayoeleza matumizi ya data, vidakuzi (cookies) na haki za watumiaji.',
    changefreq: 'monthly',
    priority: '0.5',
  },
  dmca: {
    view: 'dmca',
    path: '/dmca',
    title: 'DMCA & Copyright Disclaimer | Lupanulla Elimu Hub',
    description:
      'Official DMCA and Copyright Disclaimer for Lupanulla Elimu Hub, a non-commercial educational platform for Tanzanian students and teachers, with 24–48 hour takedown procedures.',
    h1: 'DMCA & Copyright Disclaimer',
    intro:
      'Sera ya hakimiliki na utaratibu wa kuomba kuondolewa kwa nyaraka ndani ya saa 24–48.',
    changefreq: 'monthly',
    priority: '0.5',
  },
  terms: {
    view: 'terms',
    path: '/terms',
    title: 'Terms & Conditions | Lupanulla Elimu Hub',
    description:
      'Terms and Conditions governing educational study materials, acceptable usage, and content policies on Lupanulla Elimu Hub.',
    h1: 'Terms & Conditions',
    intro:
      'Masharti na vigezo vya matumizi ya jukwaa la elimu la Lupanulla Elimu Hub.',
    changefreq: 'monthly',
    priority: '0.5',
  },
  'category-nursery': {
    view: 'category-nursery',
    path: '/category-nursery',
    title: 'Elimu ya Awali (Nursery & Pre-Primary) | Lupanulla Elimu Hub',
    description:
      'Nyenzo za Elimu ya Awali Tanzania: kusoma, kuhesabu, kuandika na shughuli za watoto wadogo.',
    h1: 'Elimu ya Awali (Nursery & Pre-Primary)',
    intro:
      'Vifaa vya kujifunzia na miongozo ya walimu kwa ngazi ya Elimu ya Awali Tanzania.',
    changefreq: 'weekly',
    priority: '0.8',
  },
  'category-primary': {
    view: 'category-primary',
    path: '/category-primary',
    title: 'Elimu ya Msingi (Standard 1–7 & PSLE) | Lupanulla Elimu Hub',
    description:
      'Notisi, vitabu na mitihani ya zamani ya Darasa la Kwanza hadi la Saba (SFNA & PSLE) Tanzania.',
    h1: 'Elimu ya Msingi (Standard 1–7 & PSLE)',
    intro:
      'Masomo yote ya Shule za Msingi, mitihani ya SFNA (Darasa la 4) na PSLE (Darasa la 7) kwa mtaala wa Tanzania.',
    changefreq: 'daily',
    priority: '0.85',
  },
  'category-secondary': {
    view: 'category-secondary',
    path: '/category-secondary',
    title: 'Sekondari O-Level (Form 1–4, FTNA & CSEE) | Lupanulla Elimu Hub',
    description:
      'Notisi zote za Kidato cha 1 hadi 4, mitihani ya NECTA FTNA na CSEE, Mock na Pre-NECTA kwa masomo yote Tanzania.',
    h1: 'Sekondari O-Level (Form 1–4, FTNA & CSEE)',
    intro:
      'Notisi za masomo yote ya O-Level, vitabu vya TIE, mitihani ya NECTA (Kidato cha 2 na 4) na majibu yake.',
    changefreq: 'daily',
    priority: '0.9',
  },
  'category-advanced': {
    view: 'category-advanced',
    path: '/category-advanced',
    title: 'Sekondari A-Level (Form 5–6 & ACSEE) | Lupanulla Elimu Hub',
    description:
      'Notisi za Kidato cha 5 na 6 (PCM, PCB, EGM, HGL, HKL, ECA), mitihani ya NECTA ACSEE na Mock kwa A-Level Tanzania.',
    h1: 'Sekondari A-Level (Form 5–6 & ACSEE)',
    intro:
      'Rasilimali za Kidato cha Tano na Sita, mada za kina, mitihani ya ACSEE na miongozo ya maabara.',
    changefreq: 'daily',
    priority: '0.9',
  },
  'category-colleges': {
    view: 'category-colleges',
    path: '/category-colleges',
    title: 'Vyuo vya Kati & Ualimu (Colleges & NACTVET) | Lupanulla Elimu Hub',
    description:
      'Moduli, mitihani na miongozo kwa vyuo vya ualimu, afya, biashara na vyuo vya kati Tanzania.',
    h1: 'Vyuo vya Kati & Ualimu (Colleges)',
    intro:
      'Nyenzo za masomo kwa ngazi ya Cheti na Stashahada katika vyuo vya ualimu, afya na biashara Tanzania.',
    changefreq: 'weekly',
    priority: '0.8',
  },
  'category-universities': {
    view: 'category-universities',
    path: '/category-universities',
    title: 'Vyuo Vikuu (Universities & Higher Learning) | Lupanulla Elimu Hub',
    description:
      'Nyaraka za kitaaluma, miongozo ya udahili (TCU), mikopo ya HESLB na rasilimali za vyuo vikuu Tanzania.',
    h1: 'Vyuo Vikuu (Universities)',
    intro:
      'Rasilimali za kitaaluma, taarifa za udahili wa TCU, HESLB na miongozo ya utafiti kwa wanafunzi wa vyuo vikuu.',
    changefreq: 'weekly',
    priority: '0.8',
  },
  'category-technical': {
    view: 'category-technical',
    path: '/category-technical',
    title: 'Vyuo vya Ufundi (VETA & Technical Education) | Lupanulla Elimu Hub',
    description:
      'Moduli na nyenzo za mafunzo ya ufundi stadi (VETA) na teknolojia ya vitendo Tanzania.',
    h1: 'Vyuo vya Ufundi (VETA & Technical)',
    intro:
      'Miongozo ya mafunzo ya ufundi stadi, uhandisi mdogo na stadi za kazi kwa wanafunzi wa VETA na vyuo vya ufundi.',
    changefreq: 'weekly',
    priority: '0.75',
  },
  'category-professional': {
    view: 'category-professional',
    path: '/category-professional',
    title: 'Mafunzo ya Kitaaluma (Professional & Certification) | Lupanulla Elimu Hub',
    description:
      'Rasilimali za mitihani ya bodi za kitaaluma (NBAA, PSPTB, ICT, Sheria) na kozi za kujiendeleza Tanzania.',
    h1: 'Mafunzo ya Kitaaluma (Professional Courses)',
    intro:
      'Vifaa vya maandalizi ya mitihani ya bodi za kitaaluma na ujuzi wa kazi Tanzania.',
    changefreq: 'weekly',
    priority: '0.75',
  },
  dashboard: {
    view: 'dashboard',
    path: '/dashboard',
    title: 'Dashboard ya Mwanafunzi | Lupanulla Elimu Hub',
    description: 'Kituo chako binafsi cha masomo kwenye Lupanulla Elimu Hub.',
    h1: 'Dashboard ya Mwanafunzi',
    intro: 'Fuatilia maendeleo yako ya masomo, alama na rasilimali ulizohifadhi.',
    noindex: true,
  },
  admin: {
    view: 'admin',
    path: '/admin',
    title: 'Admin Panel | Lupanulla Elimu Hub',
    description: 'Jopo la usimamizi wa Lupanulla Elimu Hub.',
    h1: 'Admin Panel',
    intro: 'Usimamizi wa maudhui ya Lupanulla Elimu Hub.',
    noindex: true,
  },
  workspace: {
    view: 'workspace',
    path: '/workspace',
    title: 'Workspace | Lupanulla Elimu Hub',
    description: 'Kituo cha kazi cha Google Classroom na Drive.',
    h1: 'Workspace',
    intro: 'Unganisha Google Classroom, Docs na Drive.',
    noindex: true,
  },
  upload: {
    view: 'upload',
    path: '/upload',
    title: 'Pakia Nyaraka (Upload) | Lupanulla Elimu Hub',
    description: 'Pakia notisi na mitihani ya PDF kwenye Lupanulla Elimu Hub.',
    h1: 'Pakia Nyaraka za Masomo',
    intro: 'Shiriki notisi na mitihani iliyothibitishwa na wanafunzi wa Tanzania.',
    noindex: true,
  },
  premium: {
    view: 'premium',
    path: '/premium',
    title: 'Uanachama wa Premium | Lupanulla Elimu Hub',
    description: 'Huduma za ziada kwa wanachama wa Lupanulla Elimu Hub.',
    h1: 'Uanachama wa Premium',
    intro: 'Pata ufikiaji kamili wa nyenzo na zana zote za Lupanulla Elimu Hub.',
    noindex: true,
  },
  forum: {
    view: 'forum',
    path: '/forum',
    title: 'Jukwaa la Majadiliano (Forum) | Lupanulla Elimu Hub',
    description: 'Uliza maswali na kujadiliana na wanafunzi na walimu wa Tanzania.',
    h1: 'Jukwaa la Majadiliano',
    intro: 'Shirikiana na wanafunzi wenzako katika kutatua maswali ya mitihani.',
    noindex: true,
  },
  live: {
    view: 'live',
    path: '/live',
    title: 'Vipindi Mubashara (Live Classes) | Lupanulla Elimu Hub',
    description: 'Shiriki madarasa mubashara mtandaoni kwenye Lupanulla Elimu Hub.',
    h1: 'Madarasa Mubashara',
    intro: 'Hudhuria vipindi vya masomo mubashara na walimu mahiri.',
    noindex: true,
  },
  certificates: {
    view: 'certificates',
    path: '/certificates',
    title: 'Vyeti Vyangu | Lupanulla Elimu Hub',
    description: 'Vyeti vya mafanikio ya masomo kwenye Lupanulla Elimu Hub.',
    h1: 'Vyeti vya Mafanikio',
    intro: 'Tazama na kupakua vyeti vyako vya ushiriki na ufaulu.',
    noindex: true,
  },
  leaderboard: {
    view: 'leaderboard',
    path: '/leaderboard',
    title: 'Orodha ya Vinara (Leaderboard) | Lupanulla Elimu Hub',
    description: 'Orodha ya wanafunzi wanaofanya vizuri zaidi kwenye Lupanulla Elimu Hub.',
    h1: 'Orodha ya Vinara',
    intro: 'Washiriki wanaoongoza kwa pointi za kujifunza.',
    noindex: true,
  },
  'necta-progress': {
    view: 'necta-progress',
    path: '/necta-progress',
    title: 'Ufuatiliaji wa Maandalizi ya NECTA | Lupanulla Elimu Hub',
    description: 'Fuatilia mitihani ya NECTA uliyoimaliza na maendeleo yako.',
    h1: 'Maandalizi ya Mitihani ya NECTA',
    intro: 'Pima utayari wako wa mitihani ya NECTA mwaka hadi mwaka.',
    noindex: true,
  },
  'legacy-library': {
    view: 'legacy-library',
    path: '/legacy-library',
    title: 'Maktaba | Lupanulla Elimu Hub',
    description: 'Maktaba ya nyaraka za Lupanulla Elimu Hub.',
    h1: 'Maktaba ya Nyaraka',
    intro: 'Vinjari nyaraka zilizopakiwa kwenye maktaba.',
    noindex: true,
  },
  'not-found': {
    view: 'not-found',
    path: '/not-found',
    title: '404 Page Not Found | Lupanulla Elimu Hub',
    description: 'Ukurasa unaoutafuta haujapatikana. Rudi kwenye ukurasa mkuu wa Lupanulla Elimu Hub.',
    h1: '404 — Ukurasa Haujapatikana',
    intro: 'Ukurasa unaoutafuta haujapatikana au kiungo chake kimebadilishwa.',
    noindex: true,
  },
};

export const PUBLIC_SITEMAP_VIEWS: string[] = Object.values(SEO_ROUTES)
  .filter((route) => !route.noindex)
  .map((route) => route.view);

export function getViewHref(view: string, id?: string): string {
  if (view === 'reader' && id) {
    return `/reader/${encodeURIComponent(id)}`;
  }
  if (view === 'admin') {
    return id ? `/admin?tab=${encodeURIComponent(id)}` : '/admin';
  }
  if (view === 'portal') {
    return '/';
  }
  const route = SEO_ROUTES[view];
  if (route) {
    return route.path;
  }
  return `/${encodeURIComponent(view)}`;
}

export function getCanonicalUrl(view: string, id?: string, baseUrl = CANONICAL_ORIGIN): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (view === 'reader' && id) {
    return `${cleanBase}/reader/${encodeURIComponent(id)}`;
  }
  const route = SEO_ROUTES[view];
  if (route) {
    return `${cleanBase}${route.path}`;
  }
  return `${cleanBase}/`;
}

export interface ResolvedRouteTarget {
  view: string;
  documentId: string | null;
  adminTab: string | null;
}

const HASH_ALIASES: Record<string, string> = {
  privacy: 'privacy-policy',
  'privacy-policy': 'privacy-policy',
  dmca: 'dmca',
  terms: 'terms',
  'terms-of-service': 'terms',
  contact: 'contact',
};

export function resolveRouteFromLocation(
  pathname: string,
  search = '',
  hash = ''
): ResolvedRouteTarget {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const lowerPath = cleanPath.toLowerCase();
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  // 1. Handle legacy/direct hash routes first if present (e.g. /#mitihani, /#reader?id=123)
  if (hash && hash !== '#') {
    const trimmedHash = hash.replace(/^#\/?/, '');
    const isAuthHash =
      trimmedHash.includes('access_token=') ||
      trimmedHash.includes('id_token=') ||
      trimmedHash.includes('state=');

    if (!isAuthHash) {
      if (HASH_ALIASES[trimmedHash]) {
        return { view: HASH_ALIASES[trimmedHash], documentId: null, adminTab: null };
      }
      if (trimmedHash.startsWith('reader')) {
        const params = new URLSearchParams(trimmedHash.replace(/^reader\??/, ''));
        const docId = params.get('id');
        return docId
          ? { view: 'reader', documentId: docId, adminTab: null }
          : { view: 'not-found', documentId: null, adminTab: null };
      }
      if (trimmedHash.startsWith('admin')) {
        const params = new URLSearchParams(trimmedHash.includes('?') ? trimmedHash.split('?')[1] : '');
        return { view: 'admin', documentId: null, adminTab: params.get('tab') };
      }
      if (trimmedHash === 'login' || trimmedHash === 'signup') {
        return { view: 'portal', documentId: null, adminTab: null };
      }
      if (SEO_ROUTES[trimmedHash]) {
        return { view: trimmedHash, documentId: null, adminTab: null };
      }
      return { view: 'not-found', documentId: null, adminTab: null };
    }
  }

  // 2. Handle legacy query parameter routes (?view=mitihani, ?view=reader&id=...)
  const queryView = (searchParams.get('view') || '').trim();
  const queryId = searchParams.get('id');
  const queryTab = searchParams.get('tab');

  if (queryView) {
    if (queryView === 'reader') {
      return queryId
        ? { view: 'reader', documentId: queryId, adminTab: null }
        : { view: 'not-found', documentId: null, adminTab: null };
    }
    if (queryView === 'admin') {
      return { view: 'admin', documentId: null, adminTab: queryTab };
    }
    if (SEO_ROUTES[queryView]) {
      return { view: queryView, documentId: null, adminTab: null };
    }
    return { view: 'not-found', documentId: null, adminTab: null };
  }

  // 3. Handle clean pathnames (e.g. /, /mitihani, /masomo, /reader/<id>)
  if (lowerPath === '/' || lowerPath === '/index.html') {
    return { view: 'portal', documentId: null, adminTab: null };
  }

  if (lowerPath.startsWith('/reader/')) {
    const rawDocId = cleanPath.slice('/reader/'.length).split('/')[0];
    const docId = decodeURIComponent(rawDocId || '').trim();
    return docId
      ? { view: 'reader', documentId: docId, adminTab: null }
      : { view: 'not-found', documentId: null, adminTab: null };
  }

  if (lowerPath.startsWith('/resource/')) {
    const rawDocId = cleanPath.slice('/resource/'.length).split('/')[0];
    const docId = decodeURIComponent(rawDocId || '').trim();
    return docId
      ? { view: 'reader', documentId: docId, adminTab: null }
      : { view: 'not-found', documentId: null, adminTab: null };
  }

  const slug = lowerPath.startsWith('/') ? lowerPath.slice(1) : lowerPath;
  if (slug === 'admin') {
    return { view: 'admin', documentId: null, adminTab: queryTab };
  }
  if (SEO_ROUTES[slug]) {
    return { view: slug, documentId: null, adminTab: null };
  }

  return { view: 'not-found', documentId: null, adminTab: null };
}
