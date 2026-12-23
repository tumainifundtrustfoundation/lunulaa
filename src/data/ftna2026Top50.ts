export interface Ftna2026RankedSchool {
  pos: number;
  code: string;
  name: string;
  region: string;
  gpa: string;
  ownership: 'government' | 'private';
  total: number;
  div1: number;
  div2: number;
  div3: number;
  div4: number;
  div0: number;
  url: string;
}

export interface Ftna2026RegionStat {
  region: string;
  count: number;
}

export const FTNA_2026_ANALYSIS_META = {
  title: 'Uchambuzi wa Kina: Shule 50 Bora Kitaifa — Matokeo ya Kidato cha Pili (FTNA) 2026',
  subtitle: 'Top 10 hadi Top 50 pamoja na Mchango wa Shule za Serikali, GPA Rasmi & Ushauri wa Kitaaluma',
  publishedDate: '23 Desemba 2026',
  sourceLabel: 'NECTA (matokeo.necta.go.tz/results/2026/ftna/ftna.htm)',
  sourceUrl: 'https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm',
  totalSchoolsAnalyzed: 50,
  totalRegionsRepresented: 14,
  totalCandidates: 5667,
  totalDiv1: 5628,
  totalDiv2: 33,
  totalDiv3: 5,
  totalDiv4: 1,
  totalDiv0: 0,
  div1Percent: '99.31%',
  gpaMin: '1.0435',
  gpaMax: '1.3731',
  govtCount: 5,
  govtAvgGpa: '1.3185',
  govtCandidates: 613,
  govtDiv1: 598,
  govtDiv1Percent: '97.55%',
  privateCount: 45,
  privateAvgGpa: '1.2551',
  privateCandidates: 5054,
  privateDiv1: 5030,
  privateDiv1Percent: '99.53%',
};

export const FTNA_2026_REGION_STATS: Ftna2026RegionStat[] = [
  { region: 'Dar es Salaam', count: 10 },
  { region: 'Pwani', count: 10 },
  { region: 'Arusha', count: 5 },
  { region: 'Morogoro', count: 5 },
  { region: 'Kilimanjaro', count: 4 },
  { region: 'Dodoma', count: 3 },
  { region: 'Iringa', count: 3 },
  { region: 'Mbeya', count: 2 },
  { region: 'Kagera', count: 2 },
  { region: 'Njombe', count: 2 },
  { region: 'Kigoma', count: 1 },
  { region: 'Katavi', count: 1 },
  { region: 'Geita', count: 1 },
  { region: 'Manyara', count: 1 },
];

export const FTNA_2026_TOP_50: Ftna2026RankedSchool[] = [
  { pos: 1, code: 'S0239', name: "ST. FRANCIS GIRLS' SECONDARY SCHOOL", region: 'Mbeya', gpa: '1.0435', ownership: 'private', total: 92, div1: 92, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0239.htm' },
  { pos: 2, code: 'S0295', name: 'PRECIOUS BLOOD SECONDARY SCHOOL', region: 'Arusha', gpa: '1.1369', ownership: 'private', total: 134, div1: 134, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0295.htm' },
  { pos: 3, code: 'S5555', name: 'KEMEBOS SECONDARY SCHOOL', region: 'Kagera', gpa: '1.1373', ownership: 'private', total: 71, div1: 71, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5555.htm' },
  { pos: 4, code: 'S2325', name: 'CANOSSA SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.1386', ownership: 'private', total: 100, div1: 100, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S2325.htm' },
  { pos: 5, code: 'S5201', name: "ST. JOSEPH BOYS' SCIENCE SECONDARY SCHOOL", region: 'Kilimanjaro', gpa: '1.1511', ownership: 'private', total: 87, div1: 87, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5201.htm' },
  { pos: 6, code: 'S6915', name: 'AHMES MBWENI SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.1601', ownership: 'private', total: 165, div1: 165, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S6915.htm' },
  { pos: 7, code: 'S3881', name: 'AHMES SECONDARY SCHOOL', region: 'Pwani', gpa: '1.1698', ownership: 'private', total: 140, div1: 140, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S3881.htm' },
  { pos: 8, code: 'S7738', name: 'CHALINZE MODERN ISLAMIC SECONDARY SCHOOL', region: 'Pwani', gpa: '1.1795', ownership: 'private', total: 36, div1: 36, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S7738.htm' },
  { pos: 9, code: 'S4700', name: 'LOUIS MONTFORT SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.1833', ownership: 'private', total: 48, div1: 48, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S4700.htm' },
  { pos: 10, code: 'S0298', name: "FEZA GIRLS' SECONDARY SCHOOL", region: 'Dar es Salaam', gpa: '1.1879', ownership: 'private', total: 78, div1: 77, div2: 1, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0298.htm' },
  { pos: 11, code: 'S5391', name: 'JOHN MERLINI SECONDARY SCHOOL', region: 'Dodoma', gpa: '1.1897', ownership: 'private', total: 155, div1: 155, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5391.htm' },
  { pos: 12, code: 'S1601', name: "TENGERU BOYS' SECONDARY SCHOOL", region: 'Arusha', gpa: '1.1952', ownership: 'private', total: 187, div1: 187, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S1601.htm' },
  { pos: 13, code: 'S4939', name: 'CENTENNIAL CHRISTIAN SEMINARY', region: 'Pwani', gpa: '1.1993', ownership: 'private', total: 213, div1: 213, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S4939.htm' },
  { pos: 14, code: 'S5184', name: 'ST. AUGUSTINE TAGASTE SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.1997', ownership: 'private', total: 183, div1: 183, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5184.htm' },
  { pos: 15, code: 'S5419', name: "ST. MONICA MOSHONO GIRLS' SECONDARY SCHOOL", region: 'Arusha', gpa: '1.2125', ownership: 'private', total: 101, div1: 101, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5419.htm' },
  { pos: 16, code: 'S0268', name: "BETHEL SABS GIRLS' SECONDARY SCHOOL", region: 'Iringa', gpa: '1.2129', ownership: 'private', total: 128, div1: 128, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0268.htm' },
  { pos: 17, code: 'S7071', name: 'BRIGHT FUTURE SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.2129', ownership: 'private', total: 98, div1: 98, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S7071.htm' },
  { pos: 18, code: 'S6003', name: 'AHAVA SECONDARY SCHOOL', region: 'Kigoma', gpa: '1.2222', ownership: 'private', total: 81, div1: 81, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S6003.htm' },
  { pos: 19, code: 'S4967', name: "ST. ALOYSIUS GIRLS' SECONDARY SCHOOL", region: 'Pwani', gpa: '1.2270', ownership: 'private', total: 135, div1: 135, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S4967.htm' },
  { pos: 20, code: 'S5105', name: "UMAWANJO BOYS' SECONDARY SCHOOL", region: 'Njombe', gpa: '1.2313', ownership: 'private', total: 99, div1: 99, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5105.htm' },
  { pos: 21, code: 'S4964', name: 'HERITAGE SECONDARY SCHOOL', region: 'Pwani', gpa: '1.2494', ownership: 'private', total: 167, div1: 167, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S4964.htm' },
  { pos: 22, code: 'S0130', name: 'MAUA SEMINARY', region: 'Kilimanjaro', gpa: '1.2511', ownership: 'private', total: 90, div1: 90, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0130.htm' },
  { pos: 23, code: 'S7575', name: 'REIMETA SECONDARY SCHOOL', region: 'Katavi', gpa: '1.2550', ownership: 'private', total: 10, div1: 10, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S7575.htm' },
  { pos: 24, code: 'S5154', name: "BRIGHT FUTURE GIRLS' SECONDARY SCHOOL", region: 'Dar es Salaam', gpa: '1.2642', ownership: 'private', total: 190, div1: 190, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5154.htm' },
  { pos: 25, code: 'S0119', name: 'KIBAHA SECONDARY SCHOOL', region: 'Pwani', gpa: '1.2703', ownership: 'government', total: 141, div1: 139, div2: 2, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0119.htm' },
  { pos: 26, code: 'S0189', name: "FEZA BOYS' SECONDARY SCHOOL", region: 'Dar es Salaam', gpa: '1.2772', ownership: 'private', total: 117, div1: 115, div2: 1, div3: 1, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0189.htm' },
  { pos: 27, code: 'S3933', name: 'RISING STAR SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.2825', ownership: 'private', total: 106, div1: 105, div2: 1, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S3933.htm' },
  { pos: 28, code: 'S2506', name: 'CARMEL SECONDARY SCHOOL', region: 'Morogoro', gpa: '1.2891', ownership: 'private', total: 63, div1: 63, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S2506.htm' },
  { pos: 29, code: 'S2626', name: 'CHARLOTTE SECONDARY SCHOOL', region: 'Morogoro', gpa: '1.2942', ownership: 'private', total: 130, div1: 130, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S2626.htm' },
  { pos: 30, code: 'S2354', name: 'MARIAN MATER DEI GIRLS SECONDARY SCHOOL', region: 'Pwani', gpa: '1.2991', ownership: 'private', total: 195, div1: 195, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S2354.htm' },
  { pos: 31, code: 'S5244', name: "WAJA BOYS' SECONDARY SCHOOL", region: 'Geita', gpa: '1.3056', ownership: 'private', total: 98, div1: 97, div2: 1, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5244.htm' },
  { pos: 32, code: 'S5864', name: "ST. JUDE GIRLS' SECONDARY SCHOOL", region: 'Arusha', gpa: '1.3097', ownership: 'private', total: 119, div1: 119, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5864.htm' },
  { pos: 33, code: 'S0190', name: 'ST. JOSEPH-KILOCHA SEMINARY', region: 'Njombe', gpa: '1.3098', ownership: 'private', total: 56, div1: 56, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0190.htm' },
  { pos: 34, code: 'S0110', name: 'ILBORU SECONDARY SCHOOL', region: 'Arusha', gpa: '1.3099', ownership: 'government', total: 137, div1: 135, div2: 1, div3: 1, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0110.htm' },
  { pos: 35, code: 'S0140', name: 'MZUMBE SECONDARY SCHOOL', region: 'Morogoro', gpa: '1.3123', ownership: 'government', total: 124, div1: 121, div2: 2, div3: 1, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0140.htm' },
  { pos: 36, code: 'S7474', name: 'EG WHITE SECONDARY SCHOOL', region: 'Dodoma', gpa: '1.3167', ownership: 'private', total: 21, div1: 21, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S7474.htm' },
  { pos: 37, code: 'S4213', name: "MARIAN BOYS' SECONDARY SCHOOL", region: 'Pwani', gpa: '1.3185', ownership: 'private', total: 245, div1: 243, div2: 2, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S4213.htm' },
  { pos: 38, code: 'S6749', name: "MARIAN BOY'S MLINGOTINI SECONDARY SCHOOL", region: 'Pwani', gpa: '1.3189', ownership: 'private', total: 207, div1: 202, div2: 5, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S6749.htm' },
  { pos: 39, code: 'S5470', name: 'REAL HOPE SECONDARY SCHOOL', region: 'Iringa', gpa: '1.3342', ownership: 'private', total: 98, div1: 98, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S5470.htm' },
  { pos: 40, code: 'S4986', name: 'GOLDEN SECONDARY SCHOOL', region: 'Dar es Salaam', gpa: '1.3353', ownership: 'private', total: 61, div1: 61, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S4986.htm' },
  { pos: 41, code: 'S0214', name: 'MSALATO SECONDARY SCHOOL', region: 'Dodoma', gpa: '1.3416', ownership: 'government', total: 100, div1: 95, div2: 4, div3: 1, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0214.htm' },
  { pos: 42, code: 'S6302', name: "JOY GIRLS' SECONDARY SCHOOL", region: 'Mbeya', gpa: '1.3426', ownership: 'private', total: 94, div1: 93, div2: 1, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S6302.htm' },
  { pos: 43, code: 'S0269', name: "ANWARITE GIRLS' SECONDARY SCHOOL", region: 'Kilimanjaro', gpa: '1.3473', ownership: 'private', total: 91, div1: 89, div2: 2, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0269.htm' },
  { pos: 44, code: 'S0184', name: 'AGAPE LUTHERAN JUNIOR SEMINARY', region: 'Kilimanjaro', gpa: '1.3493', ownership: 'private', total: 118, div1: 118, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0184.htm' },
  { pos: 45, code: 'S0206', name: 'KILAKALA SECONDARY SCHOOL', region: 'Morogoro', gpa: '1.3584', ownership: 'government', total: 111, div1: 108, div2: 1, div3: 1, div4: 1, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0206.htm' },
  { pos: 46, code: 'S3483', name: "ST. MARY'S-ULETE SECONDARY SCHOOL", region: 'Iringa', gpa: '1.3597', ownership: 'private', total: 118, div1: 116, div2: 2, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S3483.htm' },
  { pos: 47, code: 'S6553', name: "SR. PAULIN BOMMER GIRLS' SECONDARY SCHOOL", region: 'Pwani', gpa: '1.3673', ownership: 'private', total: 104, div1: 104, div2: 0, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S6553.htm' },
  { pos: 48, code: 'S0168', name: 'SANU SEMINARY', region: 'Manyara', gpa: '1.3684', ownership: 'private', total: 59, div1: 57, div2: 2, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0168.htm' },
  { pos: 49, code: 'S0148', name: 'RUBYA SEMINARY', region: 'Kagera', gpa: '1.3685', ownership: 'private', total: 51, div1: 49, div2: 2, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0148.htm' },
  { pos: 50, code: 'S0180', name: 'ST. FRANCIS DE SALES SEMINARY', region: 'Morogoro', gpa: '1.3731', ownership: 'private', total: 115, div1: 112, div2: 3, div3: 0, div4: 0, div0: 0, url: 'https://matokeo.necta.go.tz/results/2026/ftna/results/S0180.htm' },
];

export const FTNA_2026_SCHOOL_GROUPS = [
  {
    id: '11-20',
    label: 'Nafasi ya 11 – 20',
    summary: 'Shule zote 10 zilipata Division I kwa asilimia 100.00% (watahiniwa 1,380/1,380) — GPA 1.1897 hadi 1.2313.',
    highlight: 'Bethel Sabs Girls\' (S0268) na Bright Future (S7071) zilifungana kwa GPA 1.2129; Centennial Christian Seminary (S4939) iliongoza kwa idadi kubwa ya watahiniwa (213 wote Div I).',
    schools: FTNA_2026_TOP_50.filter((s) => s.pos >= 11 && s.pos <= 20),
  },
  {
    id: '21-35',
    label: 'Nafasi ya 21 – 35',
    summary: 'GPA 1.2494 hadi 1.3123; watahiniwa 1,743 ambapo 1,732 (99.37%) walipata Division I.',
    highlight: 'Kundi hili linajumuisha shule 3 za serikali (Kibaha #25, Ilboru #34, Mzumbe #35) pamoja na Reimeta ya Katavi (watahiniwa 10, wote Div I) na Waja Boys\' ya Geita (#31).',
    schools: FTNA_2026_TOP_50.filter((s) => s.pos >= 21 && s.pos <= 35),
  },
  {
    id: '36-50',
    label: 'Nafasi ya 36 – 50',
    summary: 'GPA 1.3167 hadi 1.3731; watahiniwa 1,593 ambapo 1,566 (98.31%) walipata Division I.',
    highlight: 'Marian Boys\' (#37) ilikuwa na idadi kubwa zaidi ya watahiniwa katika Top 50 (245; Div I: 243). Shule za serikali Msalato (#41) na Kilakala (#45) ziliwakilisha vyema Dodoma na Morogoro.',
    schools: FTNA_2026_TOP_50.filter((s) => s.pos >= 36 && s.pos <= 50),
  },
];

export const FTNA_2026_RECOMMENDATIONS: { title: string; detail: string }[] = [
  {
    title: 'Ufuatiliaji wa Mapema kwa Mwanafunzi Mmoja Mmoja',
    detail: 'Shule bora hutumia majaribio ya kila wiki na ya kati (Continuous Assessment) kubaini mapema masomo yanayowapa wanafunzi changamoto na kuanzisha madarasa ya uokoaji (remedial classes) kabla ya Kidato cha Pili.',
  },
  {
    title: 'Kukamilisha Mtaala Mapema & Mazoezi ya NECTA',
    detail: 'Kumaliza silabasi ya Kidato cha Pili angalau miezi 2–3 kabla ya mtihani hutoa muda wa kutosha kwa marudio, mitihani ya Mock, na kujifunza mbinu za kujibu maswali ya umahiri (competence-based).',
  },
  {
    title: 'Kuimarisha Maabara, Maktaba & Nyenzo za Kidijitali',
    detail: 'Wanafunzi wanaofanya mazoezi ya vitendo kwenye masomo ya Sayansi na kutumia maktaba ya notisi na past papers (kama Lupanulla Elimu Hub) hupata uelewa wa kudumu badala ya kukariri.',
  },
  {
    title: 'Ushirikiano wa Karibu Kati ya Walimu, Wazazi & Uongozi',
    detail: 'Vikao vya mara kwa mara vya mrejesho wa kitaaluma, nidhamu ya muda wa kujisomea (prep), na motisha chanya kwa walimu na wanafunzi vinachangia ufaulu wa pamoja wa darasa zima.',
  },
  {
    title: 'Kujifunza Kutoka Kwenye Shule Bora za Serikali',
    detail: 'Kibaha (1.2703), Ilboru (1.3099), Mzumbe (1.3123), Msalato (1.3416) na Kilakala (1.3584) zinathibitisha kuwa mpangilio imara wa kitaaluma na ari ya walimu huweza kushindana moja kwa moja na shule binafsi bora nchini.',
  },
];
