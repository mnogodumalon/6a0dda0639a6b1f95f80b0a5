import type { Buchungen, Katzen } from './app';

export type EnrichedKatzen = Katzen & {
  besitzerName: string;
};

export type EnrichedBuchungen = Buchungen & {
  kundeName: string;
  katzeName: string;
  zusatzleistungenName: string;
};
