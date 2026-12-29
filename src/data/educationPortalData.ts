export type EducationCategorySlug =
  | 'nursery'
  | 'primary'
  | 'secondary'
  | 'advanced'
  | 'colleges'
  | 'universities'
  | 'technical'
  | 'professional';

export type PortalResourceType =
  | 'Study Notes'
  | 'NECTA Past Papers'
  | 'Regional Mock Examinations'
  | 'School Examinations'
  | 'Pre-NECTA Examinations'
  | 'Marking Schemes'
  | 'Textbooks'
  | 'Lesson Plans'
  | 'Schemes of Work'
  | 'Teaching Guides'
  | 'Practical Guides'
  | 'College & University Resources'
  | 'Reference Materials';

export type ResourceType = PortalResourceType;

export interface EducationCategory {
  slug: EducationCategorySlug;
  title: string;
  swahiliTitle: string;
  shortDesc: string;
  overview: string;
  classes: string[];
  subjects: string[];
  examCodes: string[];
  resourceCount: number;
  officialBody: string;
  officialUrl: string;
  accentTone: 'blue' | 'green';
}

export interface PortalResource {
  id: string;
  title: string;
  subject: string;
  educationLevel: string;
  categorySlug: EducationCategorySlug;
  classOrForm: string;
  school: string;
  year: number;
  region: string;
  examinationType: string;
  resourceType: PortalResourceType;
  uploadDate: string;
  fileSize: string;
  downloads: number;
  summary: string;
  documentExcerpt?: string;
  summaryHtml?: string;
  summaryJson?: Record<string, any>;
  previewSections: { heading: string; points: string[] }[];
  externalUrl?: string;
  storagePath?: string;
  fileFormat?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'hidden';
  documentId?: string;
  tags?: string[];
  seoTitle?: string;
  metaDescription?: string;
  seoSlug?: string;
  sourceName?: string;
  sourceUrl?: string;
  copyrightAttribution?: string;
  driveFileId?: string;
}

export interface PortalNewsArticle {
  id: string;
  title: string;
  category:
    | 'Education News'
    | 'New Examination Papers'
    | 'Newly Uploaded Notes'
    | 'Selection Announcements'
    | 'Important Exam Dates'
    | (string & {});
  date: string;
  readTime: string;
  image: string;
  excerpt: string;
  body: string[];
  contentHtml?: string;
  contentJson?: Record<string, any>;
  relatedView: string;
  officialUrl?: string;
}

export interface ResultPortalItem {
  id: string;
  title: string;
  code: string;
  level: string;
  authority: string;
  latestYear: string;
  description: string;
  officialUrl: string;
  steps: string[];
}

export interface SelectionOpportunityItem {
  id: string;
  title: string;
  category: 'Form One Selections' | 'Form Five Selections' | 'Universities & Colleges' | 'Scholarships & Loans' | 'Announcements';
  authority: string;
  cycle: string;
  description: string;
  officialUrl: string;
  highlights: string[];
}

export const RESOURCE_TYPES: PortalResourceType[] = [
  'Study Notes',
  'NECTA Past Papers',
  'Regional Mock Examinations',
  'School Examinations',
  'Pre-NECTA Examinations',
  'Marking Schemes',
  'Textbooks',
  'Lesson Plans',
  'Schemes of Work',
  'Teaching Guides',
  'Practical Guides',
  'College & University Resources',
  'Reference Materials',
];

export const TANZANIA_REGIONS: string[] = [
  'National (NECTA)',
  'Dar es Salaam',
  'Arusha',
  'Kilimanjaro',
  'Mwanza',
  'Dodoma',
  'Mbeya',
  'Morogoro',
  'Tanga',
  'Iringa',
  'Kagera',
  'Tabora',
  'Shinyanga',
  'Mtwara',
  'Ruvuma',
  'Mara',
  'Singida',
  'Pwani',
  'Zanzibar',
];

export const EXAMINATION_TYPES: string[] = [
  'NECTA National',
  'SFNA (Std IV)',
  'PSLE (Std VII)',
  'FTNA (Form II)',
  'CSEE (Form IV)',
  'ACSEE (Form VI)',
  'Regional Mock',
  'Pre-NECTA',
  'School Terminal / Annual',
  'NACTVET / University',
  'Curriculum / Non-Exam',
];

export const EDUCATION_CATEGORIES: EducationCategory[] = [
  {
    slug: 'nursery',
    title: 'Nursery Education',
    swahiliTitle: 'Elimu ya Awali',
    shortDesc: 'Early literacy, numeracy workbooks, phonics charts, and playful TIE pre-primary activities.',
    overview: 'Structured Pre-Primary curriculum resources designed for early childhood learners and teachers across Tanzania, supporting foundational reading, writing, counting, health, and creative skills.',
    classes: ['Baby Class', 'Middle Class', 'Pre-Primary (Pre-Unit)'],
    subjects: ['Early Literacy (Kusoma)', 'Writing (Kuandika)', 'Early Numeracy (Kuhesabu)', 'Health & Environment', 'Creative Arts'],
    examCodes: ['Competency Checklists', 'Termly Readiness Assessments'],
    resourceCount: 0,
    officialBody: 'TIE Pre-Primary Curriculum',
    officialUrl: 'https://www.tie.go.tz/',
    accentTone: 'green',
  },
  {
    slug: 'primary',
    title: 'Primary Education',
    swahiliTitle: 'Elimu ya Msingi',
    shortDesc: 'Standard I–VII notes, TIE textbooks, SFNA Standard Four and PSLE Standard Seven past papers.',
    overview: 'Complete Tanzanian Primary School academic centre covering Standard I through Standard VII in both Kiswahili and English Medium tracks, including SFNA and PSLE national examination archives.',
    classes: ['Standard I', 'Standard II', 'Standard III', 'Standard IV', 'Standard V', 'Standard VI', 'Standard VII'],
    subjects: ['Mathematics', 'English', 'Kiswahili', 'Science & Technology', 'Social Studies', 'Civic & Moral Education', 'Vocational Skills'],
    examCodes: ['SFNA (Standard IV)', 'PSLE (Standard VII)', 'Regional Mock Exams'],
    resourceCount: 0,
    officialBody: 'NECTA & TIE Tanzania',
    officialUrl: 'https://www.necta.go.tz/',
    accentTone: 'blue',
  },
  {
    slug: 'secondary',
    title: 'Secondary Education',
    swahiliTitle: 'Sekondari (O-Level)',
    shortDesc: 'Form I–IV study notes, FTNA & CSEE NECTA papers, regional mocks, practical guides, and marking schemes.',
    overview: 'Ordinary Level (O-Level) resource hub for Form I to Form IV students and teachers, aligned with the updated Tanzania Institute of Education syllabus and NECTA competence-based assessment format.',
    classes: ['Form I', 'Form II', 'Form III', 'Form IV'],
    subjects: ['Basic Mathematics', 'Physics', 'Chemistry', 'Biology', 'Geography', 'History', 'Civics', 'Kiswahili', 'English', 'Book Keeping', 'Commerce', 'ICS / Computer'],
    examCodes: ['FTNA (Form II)', 'CSEE (Form IV)', 'Regional Mock', 'Pre-NECTA'],
    resourceCount: 0,
    officialBody: 'NECTA O-Level',
    officialUrl: 'https://www.necta.go.tz/',
    accentTone: 'blue',
  },
  {
    slug: 'advanced',
    title: 'Advanced Level',
    swahiliTitle: 'Kidato cha V & VI (A-Level)',
    shortDesc: 'Form V–VI subject notes for PCM, PCB, EGM, HGL, HKL & ECA, ACSEE papers, and lab practical manuals.',
    overview: 'Comprehensive Advanced Secondary Education hub preparing Form V and Form VI candidates for ACSEE national examinations and university entry across science, arts, and business combinations.',
    classes: ['Form V', 'Form VI'],
    subjects: ['Advanced Mathematics', 'Physics', 'Chemistry', 'Biology', 'Geography', 'Economics', 'Accountancy', 'History', 'Kiswahili', 'English Language', 'General Studies', 'BAM'],
    examCodes: ['ACSEE (Form VI)', 'TAHOSSA Regional Mocks', 'Pre-NECTA'],
    resourceCount: 0,
    officialBody: 'NECTA ACSEE & TAMISEMI',
    officialUrl: 'https://selform.tamisemi.go.tz/',
    accentTone: 'green',
  },
  {
    slug: 'colleges',
    title: 'Colleges',
    swahiliTitle: 'Vyuo vya Kati',
    shortDesc: 'NACTVET certificate and diploma guides, nursing, clinical medicine, education, and business modules.',
    overview: 'Dedicated hub for middle-level colleges regulated by NACTVET, featuring admission guides, NTA Level 4–6 lecture notes, health & allied sciences resources, and teacher training college materials.',
    classes: ['NTA Level 4 (Basic Cert)', 'NTA Level 5 (Technician)', 'NTA Level 6 (Ordinary Diploma)', 'DSEE / GATCE'],
    subjects: ['Clinical Medicine', 'Nursing & Midwifery', 'Community Development', 'Accountancy & Procurement', 'Teacher Education', 'ICT & Networking'],
    examCodes: ['NACTVET National Exams', 'DSEE / DSEE-ICT'],
    resourceCount: 0,
    officialBody: 'NACTVET Tanzania',
    officialUrl: 'https://www.nactvet.go.tz/',
    accentTone: 'blue',
  },
  {
    slug: 'universities',
    title: 'Universities',
    swahiliTitle: 'Vyuo Vikuu',
    shortDesc: 'TCU admission guidebooks, HESLB loan guidelines, undergraduate lecture summaries, and research templates.',
    overview: 'Higher education gateway covering TCU undergraduate admission criteria, programme cut-off points across UDSM, UDOM, SUA, MUHAS, MUST, Mzumbe and Ardhi, plus HESLB loan application checklists.',
    classes: ['Year 1 Undergraduate', 'Year 2 Undergraduate', 'Year 3–4 Undergraduate', 'Postgraduate / Research'],
    subjects: ['Computer Science & Engineering', 'Medicine & Pharmacy', 'Law (LL.B)', 'Economics & Finance', 'Education (B.Ed)', 'Agriculture & Environmental Science'],
    examCodes: ['TCU Admission Guidebook', 'University Semester Exams'],
    resourceCount: 0,
    officialBody: 'TCU & HESLB',
    officialUrl: 'https://www.tcu.go.tz/',
    accentTone: 'green',
  },
  {
    slug: 'technical',
    title: 'Technical Education',
    swahiliTitle: 'Elimu ya Ufundi (VETA)',
    shortDesc: 'VETA trade test papers, electrical installation, plumbing, automotive mechanics, and workshop safety.',
    overview: 'Practical technical and vocational education centre aligned with VETA, DIT, ATC, and MUST training standards, offering trade theory notes, workshop manuals, and CBA assessment papers.',
    classes: ['VETA Level I', 'VETA Level II', 'VETA Level III', 'Full Technician Certificate'],
    subjects: ['Electrical Installation', 'Motor Vehicle Mechanics', 'Civil & Building Construction', 'Welding & Fabrication', 'Solar & Renewable Energy', 'Electronics & Telecom'],
    examCodes: ['VETA CBA Assessments', 'Trade Test I–III'],
    resourceCount: 0,
    officialBody: 'VETA Tanzania',
    officialUrl: 'https://www.veta.go.tz/',
    accentTone: 'blue',
  },
  {
    slug: 'professional',
    title: 'Professional Courses',
    swahiliTitle: 'Kozi za Kitaaluma',
    shortDesc: 'CPA(T) NBAA review notes, PSPTB procurement, Law School prep, project management, and ICT skills.',
    overview: 'Career-advancing study packs and professional board examination guides for Tanzanian graduates pursuing CPA(T), CPSP(T), Bar examinations, and modern digital certifications.',
    classes: ['Foundation Level', 'Intermediate Level', 'Final / Board Level', 'Executive Short Courses'],
    subjects: ['CPA(T) Financial Reporting', 'Taxation & Auditing (TRA)', 'Procurement & Supply (PSPTB)', 'Data Analytics & Python', 'Digital Marketing', 'Public Service Interview Prep'],
    examCodes: ['NBAA CPA(T)', 'PSPTB CPSP(T)', 'PSRS Utumishi Prep'],
    resourceCount: 0,
    officialBody: 'NBAA, PSPTB & PSRS',
    officialUrl: 'https://www.nbaa.go.tz/',
    accentTone: 'green',
  },
];

export const PORTAL_RESOURCES: PortalResource[] = [];

export const RESULTS_DIRECTORY: ResultPortalItem[] = [
  {
    id: 'res-portal-sfna',
    title: 'Standard Four National Assessment (SFNA)',
    code: 'SFNA',
    level: 'Primary — Standard IV',
    authority: 'NECTA (Baraza la Mitihani la Tanzania)',
    latestYear: '2025 / 2026',
    description: 'Check official Standard Four national assessment grades by region, district council, and primary school centre number.',
    officialUrl: 'https://matokeo.necta.go.tz/results/2026/sfna/sfna.htm',
    steps: [
      'Open the direct official NECTA SFNA 2026 Results link (matokeo.necta.go.tz/results/2026/sfna/sfna.htm).',
      'Select your Region and District Council.',
      'Click your Primary School name to view candidate grades.',
    ],
  },
  {
    id: 'res-portal-psle',
    title: 'Primary School Leaving Examination (PSLE)',
    code: 'PSLE',
    level: 'Primary — Standard VII',
    authority: 'NECTA',
    latestYear: '2025 / 2026',
    description: 'Direct access to Standard Seven national results, school pass rates, and subject grade breakdowns across all regions of Mainland Tanzania.',
    officialUrl: 'https://matokeo.necta.go.tz/',
    steps: [
      'Visit matokeo.necta.go.tz and pick PSLE Results.',
      'Locate your Region and Municipal/District Council.',
      'Click your school centre code (PSxxxx) to inspect individual candidate grades and overall average.',
    ],
  },
  {
    id: 'res-portal-ftna',
    title: 'Form Two National Assessment (FTNA)',
    code: 'FTNA',
    level: 'Secondary — Form II',
    authority: 'NECTA',
    latestYear: '2025 / 2026',
    description: 'View Form Two National Assessment results, Division & GPA standing, and school performance statistics.',
    officialUrl: 'https://matokeo.necta.go.tz/results/2026/ftna/ftna.htm',
    steps: [
      'Open the direct official NECTA FTNA 2026 Results link (matokeo.necta.go.tz/results/2026/ftna/ftna.htm).',
      'Search alphabetically by your secondary school name or centre number (Sxxxx).',
      'Locate your candidate index number to view subject grades and Division.',
    ],
  },
  {
    id: 'res-portal-csee',
    title: 'Certificate of Secondary Education Examination (CSEE)',
    code: 'CSEE',
    level: 'Secondary — Form IV',
    authority: 'NECTA',
    latestYear: '2025 / 2026',
    description: 'Official Form Four NECTA national examination results for school candidates (S) and private candidates (P), including Division I–0 and subject grades.',
    officialUrl: 'https://matokeo.necta.go.tz/',
    steps: [
      'Open matokeo.necta.go.tz and choose CSEE Results.',
      'Select the starting letter of your school or private centre.',
      'Verify your Division points using our built-in NECTA GPA & Division Calculator.',
    ],
  },
  {
    id: 'res-portal-acsee',
    title: 'Advanced Certificate of Secondary Education (ACSEE)',
    code: 'ACSEE',
    level: 'Advanced Level — Form VI',
    authority: 'NECTA',
    latestYear: '2025 / 2026',
    description: 'Official Form Six national examination results used for TCU university admission, NACTVET diploma entry, and HESLB loan eligibility.',
    officialUrl: 'https://matokeo.necta.go.tz/',
    steps: [
      'Open matokeo.necta.go.tz and click ACSEE Results.',
      'Select your A-Level school or centre code.',
      'Check principal passes (A–E) and subsidiary passes (S) for TCU programme eligibility.',
    ],
  },
];

export const SELECTIONS_DIRECTORY: SelectionOpportunityItem[] = [
  {
    id: 'sel-form-one',
    title: 'Form One Selections (Uchaguzi wa Kidato cha Kwanza)',
    category: 'Form One Selections',
    authority: 'PO-RALG (OR-TAMISEMI)',
    cycle: '2026 Academic Year',
    description: 'Verify assigned government secondary schools (National, Special, Boarding, and Day schools) and download school joining instructions.',
    officialUrl: 'https://selform.tamisemi.go.tz/',
    highlights: [
      'Search by Region, District Council, Primary School, and Student Name.',
      'Download official Joining Instructions (Fomu za Kujiunga) directly from TAMISEMI.',
      'Check reporting dates and required school uniform / stationery guidelines.',
    ],
  },
  {
    id: 'sel-form-five',
    title: 'Form Five & Middle-Level College Selections (Selform)',
    category: 'Form Five Selections',
    authority: 'PO-RALG (OR-TAMISEMI)',
    cycle: '2026/2027 Intake',
    description: 'Check Form Five A-Level combinations (PCM, PCB, EGM, HGL, HKL, etc.) and government technical/health college placements via Selform.',
    officialUrl: 'https://selform.tamisemi.go.tz/',
    highlights: [
      'Includes First Round and Second Round placement lists.',
      'Covers Government A-Level High Schools plus NACTVET Health, Teaching, and Technical Colleges.',
      'Submit Selform combination changes within the official TAMISEMI window.',
    ],
  },
  {
    id: 'sel-universities-tcu',
    title: 'Tanzania Universities Admissions & Programme Guide (TCU)',
    category: 'Universities & Colleges',
    authority: 'Tanzania Commission for Universities (TCU)',
    cycle: '2026/2027 Admissions',
    description: 'Explore accredited public and private universities (UDSM, UDOM, SUA, MUHAS, MUST, Mzumbe, Ardhi, SAUT, OUT) and confirm multiple admissions.',
    officialUrl: 'https://www.tcu.go.tz/',
    highlights: [
      'Download official TCU Undergraduate & Postgraduate Admission Guidebooks.',
      'Confirm multiple admissions using your TCU confirmation code.',
      'Verify accredited degree programmes before applying.',
    ],
  },
  {
    id: 'sel-colleges-nactvet',
    title: 'Colleges Central Admission System (NACTVET CAS)',
    category: 'Universities & Colleges',
    authority: 'NACTVET Tanzania',
    cycle: '2026/2027 Intake',
    description: 'Apply for Diploma and Certificate programmes in Health & Allied Sciences, Engineering, Agriculture, Business, and Teacher Education.',
    officialUrl: 'https://www.nactvet.go.tz/',
    highlights: [
      'Access Central Admission System (CAS) for government and private colleges.',
      'Verify Award Verification Number (AVN) for Diploma holders advancing to University.',
    ],
  },
  {
    id: 'sel-heslb-loans',
    title: 'HESLB Higher Education Student Loans & Samia Scholarship',
    category: 'Scholarships & Loans',
    authority: 'HESLB & Ministry of Education (MoEST)',
    cycle: '2026/2027 Window',
    description: 'Apply for Higher Education Students’ Loans Board (OLAMS) financing and full merit-based Samia Scholarships for high-achieving STEM Form Six graduates.',
    officialUrl: 'https://olas.heslb.go.tz/',
    highlights: [
      'Prepare RITA-verified birth/death certificates before OLAMS opens.',
      'Samia Scholarship covers 100% tuition, meals, accommodation, and research for top STEM candidates.',
      'Check allocation batches and appeal deadlines through the official OLAMS portal.',
    ],
  },
  {
    id: 'sel-moest-announcements',
    title: 'Ministry of Education (MoEST) Official Calendar & Circulars',
    category: 'Announcements',
    authority: 'Ministry of Education, Science & Technology',
    cycle: '2026 Academic Calendar',
    description: 'Official school term dates, curriculum updates, TIE textbook rollouts, teacher recruitment notices, and national examination timetables.',
    officialUrl: 'https://www.moe.go.tz/',
    highlights: [
      'Updated competence-based curriculum rollout guidelines for Primary and O-Level.',
      'Official national holiday and term opening/closing dates.',
    ],
  },
];

// Production cleanup: All education news and announcements are loaded dynamically from Firestore.
export const PORTAL_NEWS_UPDATES: PortalNewsArticle[] = [];
