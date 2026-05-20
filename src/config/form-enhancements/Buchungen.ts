// Auto-generated. Per-entity form-enhancements config for "Buchungen".
// The sandbox sub-agent (Step 0) may overwrite this file with a richer config.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [
    'kunde',
    'katze',
    { row: ['anreise', 'abreise'] },
    'unterkunftstyp',
    'preis_pro_nacht',
    'zusatzleistungen',
    'gesamtpreis',
    'status',
    'notizen',
  ],
  defaults: {
    'anreise': { kind: 'today' },
    'abreise': { kind: 'todayOffset', days: 3 },
    'status': { kind: 'lookup', key: 'angefragt', label: 'Angefragt' },
    'preis_pro_nacht': { kind: 'literal', value: 0 },
    'unterkunftstyp': { kind: 'lookup', key: 'standardzimmer', label: 'Standardzimmer' },
  },
  computed: {
    '_buchung_dauer_nächte': { kind: 'dateDiff', from: 'anreise', to: 'abreise', unit: 'days' },
    '_buchung_zimmerkosten': { op: 'mul', left: { kind: 'field', key: 'preis_pro_nacht' }, right: { kind: 'dateDiff', from: 'anreise', to: 'abreise', unit: 'days' } },
    'gesamtpreis': (_fields, ctx) => {
      const zimmerkosten = (ctx.field('preis_pro_nacht') as number ?? 0)
        * (ctx.dateDiff('anreise', 'abreise') ?? 0);
      const zusatzSumme = ctx.sumOver('zusatzleistungen',
        it => Number(it.fields.preis ?? 0));
      return zimmerkosten + zusatzSumme;
    },
  },
};

// Build-time-populated field dependencies for MODUS-2 arrow functions in
// `computed`. The sub-agent leaves this empty; scripts/parse-formulas.mjs
// fills it after Step 0 by regex-extracting ctx.* calls from each function
// body. The dialog feeds these into classifyComputed so MODUS-2 entries get
// inline anchors instead of always landing in the aggregate section.
export const computedDeps: Record<string, string[]> = {
  'gesamtpreis': ['preis_pro_nacht', 'zusatzleistungen', 'anreise', 'abreise'],
};

// Build-time-populated applookup (ownKey → lookupKey) pairs found in MODUS-2
// arrow functions. Filled by scripts/parse-formulas.mjs from regex matches
// on `ctx.applookup('x','y')` and `ctx.applookupAny('x','y')`. The dialog
// merges this with MODUS-1 refs extracted at render time, so every numeric
// field the formula pulls from a selected lookup is surfaced as an inline
// hint next to the lookup combobox.
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
