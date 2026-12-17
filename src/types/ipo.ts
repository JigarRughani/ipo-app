export type IpoCategory = 'MAINBOARD' | 'SME';
export type IpoStatus = 'UPCOMING' | 'OPEN' | 'CLOSED' | 'LISTED';

export interface GmpPoint {
  /** ISO date (YYYY-MM-DD) */
  date: string;
  /** GMP in rupees per share */
  value: number;
}

export interface Gmp {
  /** Current GMP in rupees per share */
  value: number;
  /** ISO datetime of the last update */
  updatedAt: string;
  history: GmpPoint[];
  /** Where the value comes from (for attribution) */
  source?: string;
}

export interface Subscription {
  qib: number;
  nii: number;
  retail: number;
  employee?: number;
  /** Overall subscription in times (x) */
  total: number;
  updatedAt: string;
}

export interface FinancialYear {
  year: string;
  /** All values in rupees crore */
  revenue: number;
  profit: number;
  assets: number;
}

export interface Ipo {
  id: string;
  name: string;
  symbol?: string;
  category: IpoCategory;
  exchange: string;
  sector?: string;

  /** ISO dates (YYYY-MM-DD) */
  openDate: string;
  closeDate: string;
  allotmentDate?: string;
  refundDate?: string;
  listingDate?: string;

  priceBandMin: number;
  priceBandMax: number;
  lotSize: number;
  faceValue?: number;
  /** Issue size in rupees crore */
  issueSizeCr: number;
  issueType?: string;

  registrar?: string;
  /** Link to the registrar's allotment status page */
  allotmentUrl?: string;
  leadManagers?: string[];
  rhpUrl?: string;

  about?: string;
  objectives?: string[];
  strengths?: string[];
  risks?: string[];
  financials?: FinancialYear[];

  gmp?: Gmp;
  subscription?: Subscription;

  /** Final listing details (only after listing) */
  listingPrice?: number;
  /** Rating out of 5 */
  rating?: number;
  recommendation?: 'APPLY' | 'NEUTRAL' | 'AVOID';
  /** Company website, used to look up its icon (e.g. https://www.example.com) */
  website?: string;
  /** Direct image URL for the company logo; takes priority over `website` */
  logoUrl?: string;
  /** Large square site icon, used when there is no `logoUrl` */
  iconUrl?: string;
}

export interface IpoFeed {
  updatedAt: string;
  ipos: Ipo[];
}
