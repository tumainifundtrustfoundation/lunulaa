export type NectaGuideSlug = 'ftna' | 'sfna' | 'csee';

export interface NectaGuideFaq {
  question: string;
  answer: string;
}

export interface NectaGradeRow {
  grade: string;
  range: string;
  remark: string;
}

export interface Necta2026Guide {
  slug: NectaGuideSlug;
  view: string;
  path: string;
  code: 'FTNA' | 'SFNA' | 'CSEE';
  yearLabel: string;
  badgeText: string;
  h1: string;
  englishSubtitle: string;
  intro: string;
  statusNoteTitle: string;
  statusNoteBody: string;
  officialUrl: string;
  officialPortalLabel: string;
  officialHomeUrl: string;
  whatsappShareText: string;
  stepsTitle: string;
  steps: string[];
  gradeTitle: string;
  gradeRows: NectaGradeRow[];
  regionsHeading: string;
  regionsIntro: string;
  faqs: NectaGuideFaq[];
}

export const TANZANIA_ALL_REGIONS: string[] = [
  'Arusha',
  'Dar es Salaam',
  'Dodoma',
  'Geita',
  'Iringa',
  'Kagera',
  'Katavi',
  'Kigoma',
  'Kilimanjaro',
  'Lindi',
  'Manyara',
  'Mara',
  'Mbeya',
  'Morogoro',
  'Mtwara',
  'Mwanza',
  'Njombe',
  'Pemba Kaskazini',
  'Pemba Kusini',
  'Pwani',
  'Rukwa',
  'Ruvuma',
  'Shinyanga',
  'Simiyu',
  'Singida',
  'Songwe',
  'Tabora',
  'Tanga',
  'Unguja Kaskazini',
  'Unguja Kusini',
  'Unguja Mjini Magharibi',
];

export const NECTA_2026_GUIDES: Record<NectaGuideSlug, Necta2026Guide> = {
  ftna: {
    slug: 'ftna',
    view: 'matokeo-kidato-cha-pili-2026',
    path: '/matokeo-kidato-cha-pili-2026',
    code: 'FTNA',
    yearLabel: '2026 / 2027',
    badgeText: 'Matokeo Rasmi ya NECTA 2026 · FTNA',
    h1: 'Matokeo ya Kidato cha Pili 2026 (FTNA) — Form Two Results',
    englishSubtitle: 'Form Two National Assessment (FTNA) 2026/2027 Results — Mikoa Yote Tanzania',
    intro:
      'Angalia matokeo rasmi ya Kidato cha Pili 2026 (NECTA FTNA Results 2026) moja kwa moja kwa shule zote na mikoa yote ya Tanzania Bara na Zanzibar kupitia link rasmi ya matokeo.necta.go.tz/results/2026/ftna/ftna.htm.',
    statusNoteTitle: 'Link Rasmi ya Matokeo ya Kidato cha Pili 2026 (FTNA)',
    statusNoteBody:
      'Matokeo ya Upimaji wa Kitaifa wa Kidato cha Pili (FTNA) 2026 yaliyotangazwa na NECTA (23 Desemba 2026) yanapatikana moja kwa moja kupitia link rasmi: https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm.',
    officialUrl: 'https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm',
    officialPortalLabel: 'Angalia Matokeo FTNA 2026 Moja kwa Moja',
    officialHomeUrl: 'https://www.necta.go.tz/',
    whatsappShareText:
      '📢 Angalia Matokeo ya Kidato cha Pili 2026 (NECTA FTNA) kwa mikoa yote Tanzania hapa: https://www.lupanulla.co.tz/matokeo-kidato-cha-pili-2026',
    stepsTitle: 'Jinsi ya Kuangalia Matokeo ya Kidato cha Pili 2026 (FTNA)',
    steps: [
      'Bonyeza link rasmi ya moja kwa moja: matokeo.necta.go.tz/results/2026/ftna/ftna.htm (au kupitia www.necta.go.tz).',
      'Chagua sehemu ya "FTNA Results 2026" (Matokeo ya Upimaji wa Kitaifa wa Kidato cha Pili 2026).',
      'Chagua herufi ya kwanza ya jina la shule yako ya sekondari au namba ya kituo (Sxxxx / Pxxxx).',
      'Bonyeza jina la shule ili kuona orodha ya watahiniwa, alama za kila somo, GPA na Division.',
      'Unaweza pia kutumia Kikokotoo cha NECTA hapa Lupanulla kuthibitisha Division yako.',
    ],
    gradeTitle: 'Viwango vya Ufaulu wa Kidato cha Pili (FTNA)',
    gradeRows: [
      { grade: 'A', range: '75 – 100', remark: 'Bora Sana (Excellent)' },
      { grade: 'B', range: '65 – 74', remark: 'Nzuri Sana (Very Good)' },
      { grade: 'C', range: '45 – 64', remark: 'Nzuri (Good)' },
      { grade: 'D', range: '30 – 44', remark: 'Inaridhisha (Satisfactory)' },
      { grade: 'F', range: '0 – 29', remark: 'Dhaifu (Fail)' },
    ],
    regionsHeading: 'Matokeo ya Form Two 2026 — Mikoa Yote Tanzania',
    regionsIntro:
      'Matokeo ya FTNA 2026 yanajumuisha shule zote za serikali na binafsi katika mikoa yote 26 ya Tanzania Bara na mikoa 5 ya Zanzibar. Bofya mkoa wako hapa chini kufungua tovuti rasmi ya matokeo.necta.go.tz.',
    faqs: [
      {
        question: 'Matokeo ya Kidato cha Pili 2026 (FTNA) yanatoka lini?',
        answer:
          'NECTA ilitangaza mkutano wa matokeo ya Darasa la Nne (SFNA) na Kidato cha Pili (FTNA) 2026 tarehe 23 Desemba 2026 saa 5:00 asubuhi. Yanapatikana moja kwa moja kupitia https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm.',
      },
      {
        question: 'Jinsi ya kuangalia matokeo ya Form Two 2026 kwa simu?',
        answer:
          'Fungua link rasmi https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm kwenye kivinjari cha simu yako, chagua herufi ya jina la shule yako, kisha soma matokeo kwa kutumia namba yako ya mtahiniwa (Index Number).',
      },
      {
        question: 'Je, matokeo ya Kidato cha Pili 2026/2027 yanajumuisha mikoa yote?',
        answer:
          'Ndiyo. Tovuti rasmi ya NECTA (matokeo.necta.go.tz) inaorodhesha shule zote za sekondari kutoka mikoa yote ya Tanzania Bara na Zanzibar kwa mpangilio wa alfabeti (A–Z).',
      },
      {
        question: 'Nifanye nini baada ya kuona matokeo ya FTNA 2026?',
        answer:
          'Kagua masomo uliyofanya vizuri na yanayohitaji nguvu zaidi kuelekea Kidato cha Tatu na Nne (CSEE). Tumia maktaba ya notisi na past papers za bure kwenye Lupanulla Elimu Hub kujiandaa mapema.',
      },
    ],
  },
  sfna: {
    slug: 'sfna',
    view: 'matokeo-darasa-la-nne-2026',
    path: '/matokeo-darasa-la-nne-2026',
    code: 'SFNA',
    yearLabel: '2026 / 2027',
    badgeText: 'Matokeo Rasmi ya NECTA 2026 · SFNA',
    h1: 'Matokeo ya Darasa la Nne 2026 (SFNA) — Standard Four Results',
    englishSubtitle: 'Standard Four National Assessment (SFNA) 2026/2027 Results — Tanzania',
    intro:
      'Angalia matokeo rasmi ya Upimaji wa Kitaifa wa Darasa la Nne 2026 (NECTA SFNA Results 2026) moja kwa moja kwa mikoa, halmashauri na shule zote za msingi Tanzania kupitia link rasmi ya matokeo.necta.go.tz/results/2026/sfna/sfna.htm.',
    statusNoteTitle: 'Link Rasmi ya Matokeo ya Darasa la Nne 2026 (SFNA)',
    statusNoteBody:
      'Matokeo ya Upimaji wa Kitaifa wa Darasa la Nne (SFNA) 2026 yaliyotangazwa na NECTA (23 Desemba 2026) yanapatikana moja kwa moja kupitia link rasmi: https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm.',
    officialUrl: 'https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm',
    officialPortalLabel: 'Angalia Matokeo SFNA 2026 Moja kwa Moja',
    officialHomeUrl: 'https://www.necta.go.tz/',
    whatsappShareText:
      '📢 Angalia Matokeo ya Darasa la Nne 2026 (NECTA SFNA) kwa shule zote Tanzania hapa: https://www.lupanulla.co.tz/matokeo-darasa-la-nne-2026',
    stepsTitle: 'Jinsi ya Kuangalia Matokeo ya Darasa la Nne 2026 (SFNA)',
    steps: [
      'Bonyeza link rasmi ya moja kwa moja: matokeo.necta.go.tz/results/2026/sfna/sfna.htm (au kupitia www.necta.go.tz).',
      'Bonyeza kiungo cha "SFNA Results 2026" (Standard Four National Assessment).',
      'Chagua Mkoa (Region) na kisha Halmashauri/Wilaya (Council) ilipo shule ya msingi.',
      'Bonyeza jina la shule (PSxxxx) ili kuona alama za kila mwanafunzi kwa masomo yote.',
      'Ikiwa mtandao unaelemewa wakati wa uzinduzi, jaribu tena baada ya dakika chache.',
    ],
    gradeTitle: 'Viwango vya Alama vya Darasa la Nne (SFNA)',
    gradeRows: [
      { grade: 'A', range: '41 – 50', remark: 'Bora Sana (Excellent)' },
      { grade: 'B', range: '31 – 40', remark: 'Nzuri Sana (Very Good)' },
      { grade: 'C', range: '21 – 30', remark: 'Nzuri (Good)' },
      { grade: 'D', range: '11 – 20', remark: 'Inaridhisha (Satisfactory)' },
      { grade: 'E', range: '0 – 10', remark: 'Dhaifu (Poor)' },
    ],
    regionsHeading: 'Matokeo ya Darasa la Nne 2026 — Mikoa na Halmashauri',
    regionsIntro:
      'Upimaji wa Kitaifa wa Darasa la Nne (SFNA 2026) unapatikana kwa mikoa yote ya Tanzania. Chagua mkoa wako kufungua tovuti rasmi ya matokeo.necta.go.tz na kutafuta wilaya/shule husika.',
    faqs: [
      {
        question: 'Matokeo ya Darasa la Nne 2026 (SFNA) yanatangazwa lini?',
        answer:
          'NECTA ilipanga mkutano rasmi wa matokeo ya Darasa la Nne (SFNA) na Kidato cha Pili (FTNA) 2026 tarehe 23 Desemba 2026 saa 5:00 asubuhi. Yanapatikana moja kwa moja kupitia https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm.',
      },
      {
        question: 'Ninawezaje kuangalia matokeo ya upimaji wa kitaifa Darasa la Nne 2026?',
        answer:
          'Fungua https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm, chagua Mkoa, Halmashauri, na kisha jina la Shule ya Msingi ili kuona madaraja ya mtahiniwa.',
      },
      {
        question: 'Je, tovuti hii (Lupanulla) ndiyo tovuti rasmi ya NECTA?',
        answer:
          'Hapana. Lupanulla Elimu Hub ni jukwaa huru la elimu Tanzania linalokusaidia kupata viungo sahihi na vya haraka kuelekea tovuti rasmi za NECTA (www.necta.go.tz na matokeo.necta.go.tz) pamoja na notisi na past papers.',
      },
    ],
  },
  csee: {
    slug: 'csee',
    view: 'matokeo-kidato-cha-nne-2026',
    path: '/matokeo-kidato-cha-nne-2026',
    code: 'CSEE',
    yearLabel: '2026 / 2027',
    badgeText: 'Mwongozo Rasmi wa NECTA CSEE 2026/2027',
    h1: 'Matokeo ya Kidato cha Nne 2026 (CSEE) — Form Four Results',
    englishSubtitle: 'Certificate of Secondary Education Examination (CSEE) 2026/2027 Results',
    intro:
      'Jua matokeo ya Kidato cha Nne 2026/2027 (NECTA CSEE Results 2026) yanatoka lini, jinsi ya kuyaangalia kwa watahiniwa wa shule (S) na watahiniwa wa kujitegemea (P), na viungo rasmi vya www.necta.go.tz na matokeo.necta.go.tz.',
    statusNoteTitle: 'Matokeo ya Kidato cha Nne 2026/2027 Yanatoka Lini?',
    statusNoteBody:
      'Kwa kawaida, Baraza la Mitihani la Tanzania (NECTA) hutangaza matokeo ya Kidato cha Nne (CSEE) mwanzoni mwa mwezi Januari baada ya mitihani ya Novemba. Tarehe kamili ya kutolewa kwa CSEE 2026 huthibitishwa na kutangazwa rasmi na NECTA pekee kupitia www.necta.go.tz na matokeo.necta.go.tz.',
    officialUrl: 'https://matokeo.necta.go.tz/',
    officialPortalLabel: 'Fungua matokeo.necta.go.tz (CSEE)',
    officialHomeUrl: 'https://www.necta.go.tz/',
    whatsappShareText:
      '📢 Jua matokeo ya Kidato cha Nne 2026 (NECTA CSEE) yanatoka lini na link rasmi ya kuangalia matokeo: https://www.lupanulla.co.tz/matokeo-kidato-cha-nne-2026',
    stepsTitle: 'Jinsi ya Kuangalia Matokeo ya Kidato cha Nne 2026 (CSEE)',
    steps: [
      'Fungua tovuti rasmi ya matokeo ya NECTA: matokeo.necta.go.tz au www.necta.go.tz.',
      'Chagua "CSEE Results 2026" mara yatakapotangazwa rasmi na NECTA.',
      'Kwa watahiniwa wa shule tumia herufi ya kwanza ya jina la shule (Sxxxx); kwa watahiniwa binafsi chagua kituo chako (Pxxxx).',
      'Soma alama zako za masomo (A–F), pointi za Division (I, II, III, IV au 0).',
      'Tumia Kikokotoo chetu cha Division ya NECTA kupiga hesabu za pointi na mwongozo wa Combinations za A-Level.',
    ],
    gradeTitle: 'Mgawanyo wa Division za Kidato cha Nne (CSEE)',
    gradeRows: [
      { grade: 'Division I', range: '7 – 17 Points', remark: 'Ufaulu wa juu sana (Best 7 subjects)' },
      { grade: 'Division II', range: '18 – 21 Points', remark: 'Ufaulu mzuri sana' },
      { grade: 'Division III', range: '22 – 25 Points', remark: 'Ufaulu wa wastani mzuri' },
      { grade: 'Division IV', range: '26 – 33 Points', remark: 'Ufaulu wa chini (Pass)' },
      { grade: 'Division 0', range: '34 – 35 Points', remark: 'Hajafaulu (Fail)' },
    ],
    regionsHeading: 'Matokeo ya Form Four 2026/2027 — Mikoa Yote Tanzania',
    regionsIntro:
      'Mara matokeo ya CSEE 2026 yatakapotangazwa rasmi na NECTA, shule na vituo vyote kutoka mikoa yote ya Tanzania Bara na Zanzibar vitaorodheshwa kupitia matokeo.necta.go.tz.',
    faqs: [
      {
        question: 'Matokeo ya Kidato cha Nne 2026 yanatoka lini?',
        answer:
          'Tarehe rasmi hutangazwa na Baraza la Mitihani la Tanzania (NECTA) kupitia www.necta.go.tz na vyombo vya habari. Kwa mwenendo wa miaka iliyopita, matokeo ya CSEE mara nyingi hutangazwa mwezi Januari baada ya mitihani ya Novemba.',
      },
      {
        question: 'Ni wapi nitaangalia matokeo ya Form Four 2026/2027?',
        answer:
          'Matokeo rasmi yanapatikana kupitia matokeo.necta.go.tz na www.necta.go.tz. Pia unaweza kufuatilia taarifa mpya na viungo vilivyothibitishwa kwenye ukurasa huu wa Lupanulla Elimu Hub.',
      },
      {
        question: 'Ninawezaje kukokotoa pointi za Division ya NECTA (CSEE)?',
        answer:
          'Chukua alama bora 7 (A=1, B=2, C=3, D=4, F=5) na uzijumlishe. Unaweza kutumia Kikokotoo cha Division kwenye /calculator hapa Lupanulla kupata matokeo sahihi papo hapo.',
      },
    ],
  },
};

export const NECTA_2026_GUIDE_LIST: Necta2026Guide[] = [
  NECTA_2026_GUIDES.ftna,
  NECTA_2026_GUIDES.sfna,
  NECTA_2026_GUIDES.csee,
];

export const NECTA_RESULTS_HUB_FAQS: NectaGuideFaq[] = [
  {
    question: 'Ni link gani rasmi ya kuangalia matokeo ya NECTA 2026 Tanzania?',
    answer:
      'Viungo rasmi vya Baraza la Mitihani la Tanzania ni https://matokeo.necta.go.tz/ na https://www.necta.go.tz/. Kupitia tovuti hizo utapata matokeo ya SFNA, PSLE, FTNA, CSEE na ACSEE.',
  },
  {
    question: 'Je, matokeo ya Darasa la Nne 2026 (SFNA) na Kidato cha Pili 2026 (FTNA) yanapatikana wapi?',
    answer:
      'Yanapatikana moja kwa moja kupitia link rasmi za NECTA: FTNA 2026 (https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm) na SFNA 2026 (https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm).',
  },
  {
    question: 'Matokeo ya Kidato cha Nne 2026/2027 (CSEE) yanatoka lini?',
    answer:
      'Tarehe kamili hutangazwa rasmi na NECTA kupitia www.necta.go.tz. Kwa kawaida matokeo ya CSEE hutolewa mwanzoni mwa mwezi Januari baada ya mitihani ya Novemba.',
  },
  {
    question: 'Where can I check NECTA Past Papers and Division Calculator in Tanzania?',
    answer:
      'Visit /mitihani on Lupanulla Elimu Hub for free NECTA past papers (SFNA, PSLE, FTNA, CSEE, ACSEE) and /calculator to compute NECTA Division points and University GPA.',
  },
];
