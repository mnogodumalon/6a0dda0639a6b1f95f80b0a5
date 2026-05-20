// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kunden {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    telefon?: string;
    email?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    ort?: string;
  };
}

export interface Katzen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    katzenname?: string;
    rasse?: string;
    geburtsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    geschlecht?: LookupValue;
    farbe?: string;
    impfstatus?: LookupValue;
    besonderheiten?: string;
    besitzer?: string; // applookup -> URL zu 'Kunden' Record
  };
}

export interface Zusatzleistungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    beschreibung?: string;
    preis?: number;
    leistungsname?: string;
  };
}

export interface Buchungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kunde?: string; // applookup -> URL zu 'Kunden' Record
    katze?: string; // applookup -> URL zu 'Katzen' Record
    anreise?: string; // Format: YYYY-MM-DD oder ISO String
    abreise?: string; // Format: YYYY-MM-DD oder ISO String
    unterkunftstyp?: LookupValue;
    zusatzleistungen?: string;
    preis_pro_nacht?: number;
    gesamtpreis?: number;
    status?: LookupValue;
    notizen?: string;
  };
}

export const APP_IDS = {
  KUNDEN: '6a0dd9cd59bfe72b0526feba',
  KATZEN: '6a0dd9d75a5c3e45627688e2',
  ZUSATZLEISTUNGEN: '6a0dd9d89cd72d7f1a159ddc',
  BUCHUNGEN: '6a0dd9d88c797da1036f56e3',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'katzen': {
    geschlecht: [{ key: "weiblich", label: "Weiblich" }, { key: "maennlich", label: "Männlich" }, { key: "unbekannt", label: "Unbekannt" }],
    impfstatus: [{ key: "vollstaendig_geimpft", label: "Vollständig geimpft" }, { key: "teilweise_geimpft", label: "Teilweise geimpft" }, { key: "nicht_geimpft", label: "Nicht geimpft" }, { key: "unbekannt_impf", label: "Unbekannt" }],
  },
  'buchungen': {
    unterkunftstyp: [{ key: "standardzimmer", label: "Standardzimmer" }, { key: "komfortzimmer", label: "Komfortzimmer" }, { key: "suite", label: "Suite" }],
    status: [{ key: "angefragt", label: "Angefragt" }, { key: "bestaetigt", label: "Bestätigt" }, { key: "eingecheckt", label: "Eingecheckt" }, { key: "ausgecheckt", label: "Ausgecheckt" }, { key: "storniert", label: "Storniert" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kunden': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'ort': 'string/text',
  },
  'katzen': {
    'katzenname': 'string/text',
    'rasse': 'string/text',
    'geburtsdatum': 'date/date',
    'geschlecht': 'lookup/radio',
    'farbe': 'string/text',
    'impfstatus': 'lookup/select',
    'besonderheiten': 'string/textarea',
    'besitzer': 'applookup/select',
  },
  'zusatzleistungen': {
    'beschreibung': 'string/textarea',
    'preis': 'number',
    'leistungsname': 'string/text',
  },
  'buchungen': {
    'kunde': 'applookup/select',
    'katze': 'applookup/select',
    'anreise': 'date/date',
    'abreise': 'date/date',
    'unterkunftstyp': 'lookup/select',
    'zusatzleistungen': 'multipleapplookup/select',
    'preis_pro_nacht': 'number',
    'gesamtpreis': 'number',
    'status': 'lookup/select',
    'notizen': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKunden = StripLookup<Kunden['fields']>;
export type CreateKatzen = StripLookup<Katzen['fields']>;
export type CreateZusatzleistungen = StripLookup<Zusatzleistungen['fields']>;
export type CreateBuchungen = StripLookup<Buchungen['fields']>;