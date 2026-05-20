import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Kunden, Katzen, Zusatzleistungen } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { KatzenDialog } from '@/components/dialogs/KatzenDialog';
import { Button } from '@/components/ui/button';
import { IconCheck, IconCat, IconUser, IconCalendar, IconClipboardList, IconArrowLeft, IconArrowRight, IconRefresh } from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Kunde' },
  { label: 'Katze' },
  { label: 'Aufenthalt' },
  { label: 'Bestätigen' },
];

function calcNights(anreise: string, abreise: string): number {
  if (!anreise || !abreise) return 0;
  const a = new Date(anreise);
  const b = new Date(abreise);
  const diff = (b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24);
  return diff > 0 ? Math.round(diff) : 0;
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
}

export default function NeueBuchungPage() {
  // --- URL deep-link step init ---
  const initialStep = (() => {
    try {
      const hash = window.location.hash;
      const qIdx = hash.indexOf('?');
      if (qIdx === -1) return 1;
      const params = new URLSearchParams(hash.slice(qIdx + 1));
      const s = parseInt(params.get('step') ?? '', 10);
      return s >= 1 && s <= 4 ? s : 1;
    } catch {
      return 1;
    }
  })();

  const initialKundeId = (() => {
    try {
      const hash = window.location.hash;
      const qIdx = hash.indexOf('?');
      if (qIdx === -1) return null;
      const params = new URLSearchParams(hash.slice(qIdx + 1));
      return params.get('kundeId') ?? null;
    } catch {
      return null;
    }
  })();

  // --- Data state ---
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [katzen, setKatzen] = useState<Katzen[]>([]);
  const [zusatzleistungen, setZusatzleistungen] = useState<Zusatzleistungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // --- Wizard state ---
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [selectedKunde, setSelectedKunde] = useState<Kunden | null>(null);
  const [selectedKatze, setSelectedKatze] = useState<Katzen | null>(null);

  // Step 3 fields
  const [anreise, setAnreise] = useState('');
  const [abreise, setAbreise] = useState('');
  const [unterkunftstyp, setUnterkunftstyp] = useState('standardzimmer');
  const [preisPro, setPreisPro] = useState(25);
  const [selectedZusatz, setSelectedZusatz] = useState<string[]>([]);
  const [step3Error, setStep3Error] = useState('');

  // Dialog state
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);
  const [katzenDialogOpen, setKatzenDialogOpen] = useState(false);

  // Booking result
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successBookingId, setSuccessBookingId] = useState<string | null>(null);

  // --- Data loading ---
  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [k, ka, z] = await Promise.all([
        LivingAppsService.getKunden(),
        LivingAppsService.getKatzen(),
        LivingAppsService.getZusatzleistungen(),
      ]);
      setKunden(k);
      setKatzen(ka);
      setZusatzleistungen(z);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Pre-select kunde from URL param after data loads
  useEffect(() => {
    if (!loading && initialKundeId && !selectedKunde) {
      const found = kunden.find(k => k.record_id === initialKundeId);
      if (found) {
        setSelectedKunde(found);
        if (currentStep === 1) setCurrentStep(2);
      }
    }
  // run once after load
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // --- Computed values ---
  const katzenForKunde = useMemo(() => {
    if (!selectedKunde) return [];
    const kundeUrl = createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id);
    return katzen.filter(k => k.fields.besitzer === kundeUrl);
  }, [katzen, selectedKunde]);

  const nights = calcNights(anreise, abreise);

  const zusatzTotal = useMemo(() => {
    return selectedZusatz.reduce((sum, id) => {
      const z = zusatzleistungen.find(zl => zl.record_id === id);
      return sum + (z?.fields.preis ?? 0);
    }, 0);
  }, [selectedZusatz, zusatzleistungen]);

  const gesamtpreis = nights * preisPro + zusatzTotal;

  // --- Handlers ---
  function handleKundeSelect(id: string) {
    const kunde = kunden.find(k => k.record_id === id) ?? null;
    setSelectedKunde(kunde);
    setSelectedKatze(null);
    setCurrentStep(2);
  }

  function handleKatzeSelect(id: string) {
    const katze = katzen.find(k => k.record_id === id) ?? null;
    setSelectedKatze(katze);
    setCurrentStep(3);
  }

  function handleStep3Weiter() {
    setStep3Error('');
    if (!anreise) { setStep3Error('Bitte Anreisedatum angeben.'); return; }
    if (!abreise) { setStep3Error('Bitte Abreisedatum angeben.'); return; }
    if (abreise <= anreise) { setStep3Error('Das Abreisedatum muss nach dem Anreisedatum liegen.'); return; }
    setCurrentStep(4);
  }

  function toggleZusatz(id: string) {
    setSelectedZusatz(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  async function handleConfirm() {
    if (!selectedKunde || !selectedKatze) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const zusatzUrls = selectedZusatz.map(id =>
        createRecordUrl(APP_IDS.ZUSATZLEISTUNGEN, id)
      );
      const result = await LivingAppsService.createBuchungenEntry({
        kunde: createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id),
        katze: createRecordUrl(APP_IDS.KATZEN, selectedKatze.record_id),
        anreise,
        abreise,
        unterkunftstyp,
        zusatzleistungen: zusatzUrls.join(','),
        preis_pro_nacht: preisPro,
        gesamtpreis,
        status: 'angefragt',
      });
      // Extract the new booking ID from the response object
      const newId = result && typeof result === 'object'
        ? (Object.keys(result)[0] ?? 'neu')
        : 'neu';
      setSuccessBookingId(newId);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Buchung konnte nicht erstellt werden.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSelectedKunde(null);
    setSelectedKatze(null);
    setAnreise('');
    setAbreise('');
    setUnterkunftstyp('standardzimmer');
    setPreisPro(25);
    setSelectedZusatz([]);
    setStep3Error('');
    setSubmitError('');
    setSuccessBookingId(null);
    setCurrentStep(1);
  }

  const unterkunftOptions = LOOKUP_OPTIONS['buchungen']?.['unterkunftstyp'] ?? [];

  // --- Render ---
  return (
    <div className="p-4 sm:p-6">
      <IntentWizardShell
        title="Neue Buchung"
        subtitle="Buche einen Katzenhotel-Aufenthalt in wenigen Schritten."
        steps={WIZARD_STEPS}
        currentStep={successBookingId ? 5 : currentStep}
        onStepChange={setCurrentStep}
        loading={loading}
        error={error}
        onRetry={fetchAll}
      >
        {/* SUCCESS STATE */}
        {successBookingId ? (
          <div className="rounded-2xl border bg-card p-6 sm:p-8 flex flex-col items-center gap-6 text-center">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
              <IconCheck size={32} className="text-green-600" stroke={2.5} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground mb-1">Buchung erfolgreich erstellt!</h2>
              <p className="text-sm text-muted-foreground">
                Die Buchung wurde angelegt und hat den Status <span className="font-medium text-foreground">Angefragt</span>.
              </p>
            </div>
            <div className="w-full rounded-xl border bg-muted/40 p-4 text-left space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kunde</span>
                <span className="font-medium">{selectedKunde?.fields.vorname} {selectedKunde?.fields.nachname}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Katze</span>
                <span className="font-medium">{selectedKatze?.fields.katzenname}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Anreise</span>
                <span className="font-medium">{formatDate(anreise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Abreise</span>
                <span className="font-medium">{formatDate(abreise)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Gesamtpreis</span>
                <span>{gesamtpreis.toFixed(2)} €</span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <Button variant="outline" className="flex-1 gap-2" onClick={handleReset}>
                <IconRefresh size={16} stroke={2} />
                Neue Buchung
              </Button>
              <Button className="flex-1 gap-2" asChild>
                <a href="#/buchungen">
                  <IconClipboardList size={16} stroke={2} />
                  Zur Übersicht
                </a>
              </Button>
            </div>
          </div>
        ) : currentStep === 1 ? (
          /* STEP 1: Kunde auswählen */
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <IconUser size={16} className="text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Kunden auswählen</h2>
                <p className="text-xs text-muted-foreground">Wähle den Kunden aus oder lege einen neuen an.</p>
              </div>
            </div>
            <EntitySelectStep
              items={kunden.map(k => ({
                id: k.record_id,
                title: `${k.fields.vorname ?? ''} ${k.fields.nachname ?? ''}`.trim() || '(Kein Name)',
                subtitle: k.fields.email ?? k.fields.telefon ?? undefined,
              }))}
              onSelect={handleKundeSelect}
              searchPlaceholder="Kunden suchen..."
              emptyText="Noch keine Kunden vorhanden."
              createLabel="Neuen Kunden anlegen"
              onCreateNew={() => setKundenDialogOpen(true)}
              createDialog={
                <KundenDialog
                  open={kundenDialogOpen}
                  onClose={() => setKundenDialogOpen(false)}
                  onSubmit={async (fields) => {
                    const result = await LivingAppsService.createKundenEntry(fields);
                    await fetchAll();
                    // Auto-select the newly created customer
                    if (result && typeof result === 'object') {
                      const newId = Object.keys(result)[0];
                      if (newId) {
                        const fresh = await LivingAppsService.getKunden();
                        setKunden(fresh);
                        const newKunde = fresh.find(k => k.record_id === newId);
                        if (newKunde) {
                          setKundenDialogOpen(false);
                          setSelectedKunde(newKunde);
                          setSelectedKatze(null);
                          setCurrentStep(2);
                        }
                      }
                    }
                    setKundenDialogOpen(false);
                  }}
                />
              }
            />
          </div>
        ) : currentStep === 2 ? (
          /* STEP 2: Katze auswählen */
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <IconCat size={16} className="text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Katze auswählen</h2>
                <p className="text-xs text-muted-foreground">
                  Katzen von <span className="font-medium">{selectedKunde?.fields.vorname} {selectedKunde?.fields.nachname}</span>
                </p>
              </div>
            </div>
            <EntitySelectStep
              items={katzenForKunde.map(k => ({
                id: k.record_id,
                title: k.fields.katzenname ?? '(Kein Name)',
                subtitle: [k.fields.rasse, k.fields.geschlecht?.label].filter(Boolean).join(' · ') || undefined,
                status: k.fields.impfstatus
                  ? { key: k.fields.impfstatus.key, label: k.fields.impfstatus.label }
                  : undefined,
              }))}
              onSelect={handleKatzeSelect}
              searchPlaceholder="Katze suchen..."
              emptyText="Noch keine Katzen für diesen Kunden vorhanden."
              createLabel="Neue Katze anlegen"
              onCreateNew={() => setKatzenDialogOpen(true)}
              createDialog={
                <KatzenDialog
                  open={katzenDialogOpen}
                  onClose={() => setKatzenDialogOpen(false)}
                  kundenList={kunden}
                  defaultValues={
                    selectedKunde
                      ? { besitzer: createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id) }
                      : undefined
                  }
                  onSubmit={async (fields) => {
                    const result = await LivingAppsService.createKatzenEntry(fields);
                    const fresh = await LivingAppsService.getKatzen();
                    setKatzen(fresh);
                    if (result && typeof result === 'object') {
                      const newId = Object.keys(result)[0];
                      if (newId) {
                        const newKatze = fresh.find(k => k.record_id === newId);
                        if (newKatze) {
                          setKatzenDialogOpen(false);
                          setSelectedKatze(newKatze);
                          setCurrentStep(3);
                          return;
                        }
                      }
                    }
                    setKatzenDialogOpen(false);
                  }}
                />
              }
            />
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground"
              onClick={() => setCurrentStep(1)}
            >
              <IconArrowLeft size={15} stroke={2} />
              Zurück zu Kunden
            </Button>
          </div>
        ) : currentStep === 3 ? (
          /* STEP 3: Aufenthalt konfigurieren */
          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <IconCalendar size={16} className="text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Aufenthalt konfigurieren</h2>
                <p className="text-xs text-muted-foreground">
                  Lege Zeitraum, Unterkunft und Zusatzleistungen fest.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Anreise */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground" htmlFor="anreise">
                  Anreise
                </label>
                <input
                  id="anreise"
                  type="date"
                  value={anreise}
                  onChange={e => setAnreise(e.target.value)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              {/* Abreise */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground" htmlFor="abreise">
                  Abreise
                </label>
                <input
                  id="abreise"
                  type="date"
                  value={abreise}
                  min={anreise || undefined}
                  onChange={e => setAbreise(e.target.value)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Unterkunftstyp */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground" htmlFor="unterkunftstyp">
                  Unterkunftstyp
                </label>
                <select
                  id="unterkunftstyp"
                  value={unterkunftstyp}
                  onChange={e => setUnterkunftstyp(e.target.value)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {unterkunftOptions.map(opt => (
                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                  ))}
                </select>
              </div>
              {/* Preis pro Nacht */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground" htmlFor="preis-nacht">
                  Preis pro Nacht (€)
                </label>
                <input
                  id="preis-nacht"
                  type="number"
                  min={0}
                  step={0.5}
                  value={preisPro}
                  onChange={e => setPreisPro(parseFloat(e.target.value) || 0)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            {/* Zusatzleistungen */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Zusatzleistungen</p>
              {zusatzleistungen.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3">Keine Zusatzleistungen vorhanden.</p>
              ) : (
                <div className="space-y-2">
                  {zusatzleistungen.map(z => {
                    const checked = selectedZusatz.includes(z.record_id);
                    return (
                      <button
                        key={z.record_id}
                        type="button"
                        onClick={() => toggleZusatz(z.record_id)}
                        className={`w-full text-left flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                          checked
                            ? 'border-primary bg-primary/5'
                            : 'border-border bg-card hover:bg-accent'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          checked ? 'bg-primary border-primary' : 'border-muted-foreground/40'
                        }`}>
                          {checked && <IconCheck size={12} stroke={3} className="text-primary-foreground" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium truncate block">{z.fields.leistungsname ?? '—'}</span>
                          {z.fields.beschreibung && (
                            <span className="text-xs text-muted-foreground truncate block">{z.fields.beschreibung}</span>
                          )}
                        </div>
                        <span className="text-sm font-semibold shrink-0 text-foreground">
                          {z.fields.preis != null ? `${z.fields.preis.toFixed(2)} €` : '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live price summary */}
            {(anreise && abreise && abreise > anreise) && (
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2 text-sm">
                <p className="font-semibold text-foreground mb-1">Preisübersicht</p>
                <div className="flex justify-between text-muted-foreground">
                  <span>{nights} Nacht{nights !== 1 ? 'e' : ''} × {preisPro.toFixed(2)} €</span>
                  <span>{(nights * preisPro).toFixed(2)} €</span>
                </div>
                {selectedZusatz.map(id => {
                  const z = zusatzleistungen.find(zl => zl.record_id === id);
                  if (!z) return null;
                  return (
                    <div key={id} className="flex justify-between text-muted-foreground">
                      <span>{z.fields.leistungsname}</span>
                      <span>{(z.fields.preis ?? 0).toFixed(2)} €</span>
                    </div>
                  );
                })}
                <div className="flex justify-between font-bold text-foreground border-t pt-2 mt-1">
                  <span>Gesamtpreis</span>
                  <span>{gesamtpreis.toFixed(2)} €</span>
                </div>
              </div>
            )}

            {step3Error && (
              <p className="text-sm text-destructive">{step3Error}</p>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground sm:mr-auto"
                onClick={() => setCurrentStep(2)}
              >
                <IconArrowLeft size={15} stroke={2} />
                Zurück
              </Button>
              <Button className="gap-2 sm:ml-auto" onClick={handleStep3Weiter}>
                Weiter
                <IconArrowRight size={15} stroke={2} />
              </Button>
            </div>
          </div>
        ) : currentStep === 4 ? (
          /* STEP 4: Zusammenfassung & Bestätigen */
          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <IconClipboardList size={16} className="text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Zusammenfassung & Bestätigen</h2>
                <p className="text-xs text-muted-foreground">Überprüfe alle Angaben und bestätige die Buchung.</p>
              </div>
            </div>

            <div className="rounded-xl border bg-card divide-y overflow-hidden">
              {/* Kunde */}
              <div className="flex items-start gap-3 p-4">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconUser size={15} className="text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Kunde</p>
                  <p className="font-medium text-sm truncate">
                    {selectedKunde?.fields.vorname} {selectedKunde?.fields.nachname}
                  </p>
                  {selectedKunde?.fields.email && (
                    <p className="text-xs text-muted-foreground truncate">{selectedKunde.fields.email}</p>
                  )}
                </div>
              </div>
              {/* Katze */}
              <div className="flex items-start gap-3 p-4">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconCat size={15} className="text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Katze</p>
                  <p className="font-medium text-sm truncate">{selectedKatze?.fields.katzenname}</p>
                  {selectedKatze?.fields.rasse && (
                    <p className="text-xs text-muted-foreground">{selectedKatze.fields.rasse}</p>
                  )}
                </div>
              </div>
              {/* Zeitraum */}
              <div className="flex items-start gap-3 p-4">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconCalendar size={15} className="text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Zeitraum</p>
                  <p className="font-medium text-sm">
                    {formatDate(anreise)} – {formatDate(abreise)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {nights} Nacht{nights !== 1 ? 'e' : ''} · {unterkunftOptions.find(o => o.key === unterkunftstyp)?.label ?? unterkunftstyp}
                  </p>
                </div>
              </div>
              {/* Zusatzleistungen */}
              {selectedZusatz.length > 0 && (
                <div className="p-4">
                  <p className="text-xs text-muted-foreground mb-2">Zusatzleistungen</p>
                  <div className="space-y-1">
                    {selectedZusatz.map(id => {
                      const z = zusatzleistungen.find(zl => zl.record_id === id);
                      return z ? (
                        <div key={id} className="flex justify-between text-sm">
                          <span className="text-foreground">{z.fields.leistungsname}</span>
                          <span className="text-muted-foreground">{(z.fields.preis ?? 0).toFixed(2)} €</span>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>
              )}
              {/* Preisaufschlüsselung */}
              <div className="p-4 bg-muted/30 space-y-1.5">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Unterkunft ({nights} × {preisPro.toFixed(2)} €)</span>
                  <span>{(nights * preisPro).toFixed(2)} €</span>
                </div>
                {zusatzTotal > 0 && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Zusatzleistungen</span>
                    <span>{zusatzTotal.toFixed(2)} €</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-foreground text-base border-t pt-2 mt-1">
                  <span>Gesamtpreis</span>
                  <span>{gesamtpreis.toFixed(2)} €</span>
                </div>
              </div>
            </div>

            {submitError && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
                {submitError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground sm:mr-auto"
                onClick={() => setCurrentStep(3)}
                disabled={submitting}
              >
                <IconArrowLeft size={15} stroke={2} />
                Zurück
              </Button>
              <Button
                className="gap-2 sm:ml-auto"
                onClick={handleConfirm}
                disabled={submitting}
              >
                {submitting ? (
                  <>Buchung wird erstellt...</>
                ) : (
                  <>
                    <IconCheck size={15} stroke={2.5} />
                    Buchung erstellen
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}
      </IntentWizardShell>
    </div>
  );
}
