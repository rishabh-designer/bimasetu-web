/** One insurer's column in the report. `insurer: null` is a slot Setu has no quote for. */
export interface QuoteColumn {
  insurer: string | null;
  premium: number | null;
  /** 18% GST and the premium with it: Setu's figures, else worked out from the premium */
  gst: number | null;
  total: number | null;
  cover: string | null;
  validUntil: string | null;
}

export interface Detail {
  label: string;
  value: string;
  /** a smaller second line under the value */
  note?: string;
}

/** `values` has one entry per column; '-' where Setu has nothing. */
export interface Row {
  label: string;
  values: string[];
  /** set when the row carries on from, or into, another: they are drawn without a gap */
  continued?: boolean;
  continues?: boolean;
  /** a short line of figures: less padding, ruled off from the next */
  compact?: boolean;
}

export interface Section {
  title: string;
  rows: Row[];
}

export interface Report {
  productId: number;
  productName: string;
  company: string;
  /** DD/MM/YYYY */
  date: string;
  columns: QuoteColumn[];
  details: Detail[];
  /** Rate, net premium, GST, stamp duty and total, one value per column. */
  premium: Row[];
  sections: Section[];
  /** Plain statements about what is real and what is missing; shown outside the report. */
  notes: string[];
}
