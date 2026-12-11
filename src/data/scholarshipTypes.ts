export type ScholarshipRegion =
  | 'Tanzania & Afrika Mashariki'
  | 'Afrika Nzima'
  | 'Uingereza & Ireland'
  | 'Ulaya (Continental Europe)'
  | 'Marekani & Kanada'
  | 'Asia & Mashariki ya Kati'
  | 'Australia & Pasifiki'
  | 'Mashirika ya Kimataifa';

export type ScholarshipLevel =
  | 'Sekondari / UWC'
  | 'Shahada ya Kwanza (Bachelor)'
  | 'Uzamili (Masters)'
  | 'Uzamivu (PhD & Postdoc)'
  | 'Fellowship / Mafunzo Mafupi';

export type ScholarshipFunding =
  | 'Ufadhili Kamili (Full Funding)'
  | 'Sehemu / Ada (Partial / Merit)'
  | 'Utafiti / Kubadilishana (Research / Exchange)';

export interface GlobalScholarship {
  id: string;
  title: string;
  provider: string;
  country: string;
  region: ScholarshipRegion;
  levels: ScholarshipLevel[];
  fundingType: ScholarshipFunding;
  fields: string;
  descriptionSw: string;
  eligibilitySummary: string;
  url: string;
  tags: string[];
}
