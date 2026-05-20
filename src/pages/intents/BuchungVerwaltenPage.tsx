import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { EnrichedBuchungen } from '@/types/enriched';
import { LivingAppsService } from '@/services/livingAppsService';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBuchungen } from '@/lib/enrich';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IconCheck, IconX, IconPencil, IconArrowRight, IconRefresh } from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Buchung auswählen' },
  { label: 'Details & Status' },
  { label: 'Bestätigen' },
];

const STATUS_OPTIONS = [
  { key: 'angefragt', label: 'Angefragt' },
  { key: 'bestaetigt', label: 'Bestätigt' },
  { key: 'eingecheckt', label: 'Eingecheckt' },
  { key: 'ausgecheckt', label: 'Ausgecheckt' },
  { key: 'storniert', label: 'Storniert' },
];

function getLabelForKey(key: string): string {
  return STATUS_OPTIONS.find(o => o.key === key)?.label ?? key;
}

// Allowed transitions from current status
function getAllowedTransitions(currentKey: string): { key: string; label: string; variant: 'default' | 'destructive' | 'outline' }[] {
  switch (currentKey) {
    case 'angefragt':
      return [
        { key: 'bestaetigt', label: 'Bestätigen', variant: 'default' },
        { key: 'storniert', label: 'Stornieren', variant: 'destructive' },
      ];
    case 'bestaetigt':
      return [
        { key: 'eingecheckt', label: 'Einchecken', variant: 'default' },
        { key: 'storniert', label: 'Stornieren', variant: 'destructive' },
      ];
    case 'eingecheckt':
      return [
        { key: 'ausgecheckt', label: 'Auschecken', variant: 'default' },
        { key: 'storniert', label: 'Stornieren', variant: 'destructive' },
      ];
    case 'ausgecheckt':
      return [];
    case 'storniert':
      return [];
    default:
      return [
        { key: 'bestaetigt', label: 'Bestätigen', variant: 'default' },
        { key: 'storniert', label: 'Stornieren', variant: 'destructive' },
      ];
  }
}

function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '–';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function BuchungVerwaltenPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { buchungen, kunden, katzen, zusatzleistungen, loading, error, fetchAll, kundenMap, katzenMap, zusatzleistungenMap } = useDashboardData();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedBuchung, setSelectedBuchung] = useState<EnrichedBuchungen | null>(null);

  // Edit state for step 2
  const [newStatusKey, setNewStatusKey] = useState<string | null>(null);
  const [editedNotizen, setEditedNotizen] = useState('');
  const [editedGesamtpreis, setEditedGesamtpreis] = useState('');
  const [storniereDialogOpen, setStorniereDialogOpen] = useState(false);
  const [pendingStorniereKey, setPendingStorniereKey] = useState<string | null>(null);

  // Save state for step 3
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const enrichedBuchungen = useMemo(
    () => enrichBuchungen(buchungen, { kundenMap, katzenMap, zusatzleistungenMap }),
    [buchungen, kundenMap, katzenMap, zusatzleistungenMap]
  );

  // Deep-linking: read ?buchungId and ?step from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    const buchungId = params.get('buchungId');
    const stepParam = parseInt(params.get('step') ?? '', 10);

    if (buchungId && enrichedBuchungen.length > 0) {
      const found = enrichedBuchungen.find(b => b.record_id === buchungId);
      if (found) {
        setSelectedBuchung(found);
        setEditedNotizen(found.fields.notizen ?? '');
        setEditedGesamtpreis(found.fields.gesamtpreis !== undefined ? String(found.fields.gesamtpreis) : '');
        const targetStep = stepParam >= 1 && stepParam <= 3 ? stepParam : 2;
        setCurrentStep(targetStep);
      }
    }
  // Only run after data loaded
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrichedBuchungen.length > 0 ? 'loaded' : 'empty']);

  // Sync step to URL
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (currentStep > 1) {
      params.set('step', String(currentStep));
    } else {
      params.delete('step');
    }
    if (selectedBuchung) {
      params.set('buchungId', selectedBuchung.record_id);
    } else {
      params.delete('buchungId');
    }
    setSearchParams(params, { replace: true });
  }, [currentStep, selectedBuchung]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSelectBuchung(id: string) {
    const found = enrichedBuchungen.find(b => b.record_id === id);
    if (!found) return;
    setSelectedBuchung(found);
    setNewStatusKey(null);
    setEditedNotizen(found.fields.notizen ?? '');
    setEditedGesamtpreis(found.fields.gesamtpreis !== undefined ? String(found.fields.gesamtpreis) : '');
    setSaveError(null);
    setSaveSuccess(false);
    setCurrentStep(2);
  }

  function handleStatusTransition(key: string) {
    if (key === 'storniert') {
      setPendingStorniereKey(key);
      setStorniereDialogOpen(true);
    } else {
      setNewStatusKey(key);
    }
  }

  function confirmStornieren() {
    if (pendingStorniereKey) {
      setNewStatusKey(pendingStorniereKey);
    }
    setStorniereDialogOpen(false);
    setPendingStorniereKey(null);
  }

  function handleProceedToConfirm() {
    setCurrentStep(3);
  }

  async function handleSave() {
    if (!selectedBuchung) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updates: Record<string, unknown> = {};
      if (newStatusKey !== null) {
        updates.status = newStatusKey; // plain string key!
      }
      const notizen = editedNotizen.trim();
      if (notizen !== (selectedBuchung.fields.notizen ?? '').trim()) {
        updates.notizen = notizen;
      }
      const parsedPreis = editedGesamtpreis !== '' ? parseFloat(editedGesamtpreis) : undefined;
      if (parsedPreis !== undefined && parsedPreis !== selectedBuchung.fields.gesamtpreis) {
        updates.gesamtpreis = parsedPreis;
      }
      await LivingAppsService.updateBuchungenEntry(selectedBuchung.record_id, updates);
      await fetchAll();
      setSaveSuccess(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen');
    } finally {
      setSaving(false);
    }
  }

  function handleRestart() {
    setSelectedBuchung(null);
    setNewStatusKey(null);
    setEditedNotizen('');
    setEditedGesamtpreis('');
    setSaveError(null);
    setSaveSuccess(false);
    setCurrentStep(1);
  }

  // Build items for EntitySelectStep
  const selectItems = useMemo(() =>
    enrichedBuchungen.map(b => ({
      id: b.record_id,
      title: b.kundeName || `Buchung #${b.record_id.slice(-4)}`,
      subtitle: [
        b.fields.anreise ? formatDate(b.fields.anreise) : null,
        b.fields.abreise ? formatDate(b.fields.abreise) : null,
      ].filter(Boolean).join(' – ') + (b.katzeName ? ` · ${b.katzeName}` : ''),
      status: b.fields.status
        ? { key: b.fields.status.key, label: b.fields.status.label }
        : undefined,
      stats: b.fields.gesamtpreis !== undefined
        ? [{ label: 'Gesamtpreis', value: `€${b.fields.gesamtpreis.toFixed(2)}` }]
        : [],
    })),
    [enrichedBuchungen]
  );

  // Determine what changed for step 3 summary
  const originalStatusKey = selectedBuchung?.fields.status?.key ?? '';
  const originalStatusLabel = selectedBuchung?.fields.status?.label ?? '–';
  const originalNotizen = selectedBuchung?.fields.notizen ?? '';
  const originalGesamtpreis = selectedBuchung?.fields.gesamtpreis;

  const statusChanged = newStatusKey !== null && newStatusKey !== originalStatusKey;
  const notizenChanged = editedNotizen.trim() !== originalNotizen.trim();
  const parsedEditedPreis = editedGesamtpreis !== '' ? parseFloat(editedGesamtpreis) : undefined;
  const preisChanged = parsedEditedPreis !== undefined && parsedEditedPreis !== originalGesamtpreis;

  const hasAnyChange = statusChanged || notizenChanged || preisChanged;

  const allowedTransitions = selectedBuchung
    ? getAllowedTransitions(selectedBuchung.fields.status?.key ?? '')
    : [];

  // Additional services resolve for display
  const zusatzleistungItems = useMemo(() => {
    if (!selectedBuchung?.fields.zusatzleistungen) return [];
    const raw = selectedBuchung.fields.zusatzleistungen;
    // multipleapplookup may be stored as comma-separated URLs or a single URL
    const urls = Array.isArray(raw) ? raw : String(raw).split(',').map(s => s.trim()).filter(Boolean);
    return urls.map(url => {
      const id = LivingAppsService ? url.match(/([a-f0-9]{24})$/i)?.[1] ?? null : null;
      if (!id) return null;
      const r = zusatzleistungenMap.get(id);
      if (!r) return null;
      return { name: r.fields.leistungsname ?? '–', preis: r.fields.preis };
    }).filter(Boolean) as { name: string; preis?: number }[];
  }, [selectedBuchung, zusatzleistungenMap]);

  // Suppress unused var warnings for imports that are required
  void kunden;
  void katzen;
  void zusatzleistungen;

  return (
    <IntentWizardShell
      title="Buchung verwalten"
      subtitle="Wähle eine Buchung aus, aktualisiere den Status und speichere die Änderungen."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── STEP 1: Buchung auswählen ── */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Wähle die Buchung aus, die du bearbeiten möchtest.
          </p>
          <EntitySelectStep
            items={selectItems}
            onSelect={handleSelectBuchung}
            searchPlaceholder="Buchung suchen (Kunde, Katze, Datum...)"
            emptyText="Keine Buchungen gefunden."
          />
        </div>
      )}

      {/* ── STEP 2: Details & Status aktualisieren ── */}
      {currentStep === 2 && selectedBuchung && (
        <div className="space-y-6">
          {/* Booking detail card */}
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div>
                  <h2 className="font-semibold text-base truncate">
                    {selectedBuchung.kundeName || `Buchung #${selectedBuchung.record_id.slice(-4)}`}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {selectedBuchung.katzeName && `Katze: ${selectedBuchung.katzeName}`}
                  </p>
                </div>
              </div>
              <StatusBadge
                statusKey={selectedBuchung.fields.status?.key}
                label={selectedBuchung.fields.status?.label}
              />
            </div>

            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Anreise</p>
                <p className="text-sm font-medium">{formatDate(selectedBuchung.fields.anreise)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Abreise</p>
                <p className="text-sm font-medium">{formatDate(selectedBuchung.fields.abreise)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Unterkunftstyp</p>
                <p className="text-sm font-medium">{selectedBuchung.fields.unterkunftstyp?.label ?? '–'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Preis pro Nacht</p>
                <p className="text-sm font-medium">
                  {selectedBuchung.fields.preis_pro_nacht !== undefined
                    ? `€${selectedBuchung.fields.preis_pro_nacht.toFixed(2)}`
                    : '–'}
                </p>
              </div>

              {zusatzleistungItems.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground mb-1">Zusatzleistungen</p>
                  <ul className="space-y-0.5">
                    {zusatzleistungItems.map((z, i) => (
                      <li key={i} className="text-sm flex justify-between max-w-xs">
                        <span>{z.name}</span>
                        {z.preis !== undefined && (
                          <span className="text-muted-foreground">€{z.preis.toFixed(2)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedBuchung.fields.notizen && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground mb-0.5">Notizen</p>
                  <p className="text-sm">{selectedBuchung.fields.notizen}</p>
                </div>
              )}
            </div>
          </div>

          {/* Status transition buttons */}
          {allowedTransitions.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Status aktualisieren</Label>
              <div className="flex flex-wrap gap-2">
                {allowedTransitions.map(t => {
                  const isSelected = newStatusKey === t.key;
                  return (
                    <Button
                      key={t.key}
                      variant={isSelected ? 'default' : t.variant === 'destructive' ? 'destructive' : 'outline'}
                      onClick={() => handleStatusTransition(t.key)}
                      className={isSelected ? 'ring-2 ring-primary ring-offset-1' : ''}
                    >
                      {t.variant === 'destructive'
                        ? <IconX size={15} stroke={2} className="mr-1.5" />
                        : <IconCheck size={15} stroke={2} className="mr-1.5" />
                      }
                      {t.label}
                    </Button>
                  );
                })}
              </div>
              {newStatusKey && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  Status wird geändert:
                  <StatusBadge statusKey={originalStatusKey} label={originalStatusLabel} />
                  <IconArrowRight size={12} />
                  <StatusBadge statusKey={newStatusKey} label={getLabelForKey(newStatusKey)} />
                </p>
              )}
            </div>
          )}

          {allowedTransitions.length === 0 && (
            <div className="rounded-xl border bg-muted/30 p-3 text-sm text-muted-foreground">
              Diese Buchung hat den Status <strong>{selectedBuchung.fields.status?.label}</strong> – es sind keine weiteren Statusänderungen möglich.
            </div>
          )}

          {/* Editable Gesamtpreis */}
          <div className="space-y-1.5">
            <Label htmlFor="gesamtpreis" className="text-sm font-semibold flex items-center gap-1.5">
              <IconPencil size={14} stroke={2} />
              Gesamtpreis anpassen (€)
            </Label>
            <Input
              id="gesamtpreis"
              type="number"
              step="0.01"
              min="0"
              placeholder={originalGesamtpreis !== undefined ? String(originalGesamtpreis) : '0.00'}
              value={editedGesamtpreis}
              onChange={e => setEditedGesamtpreis(e.target.value)}
              className="max-w-xs"
            />
            {preisChanged && (
              <p className="text-xs text-muted-foreground">
                Wird geändert: €{originalGesamtpreis?.toFixed(2) ?? '–'} → €{parsedEditedPreis?.toFixed(2)}
              </p>
            )}
          </div>

          {/* Editable Notizen */}
          <div className="space-y-1.5">
            <Label htmlFor="notizen" className="text-sm font-semibold flex items-center gap-1.5">
              <IconPencil size={14} stroke={2} />
              Notizen
            </Label>
            <Textarea
              id="notizen"
              rows={3}
              placeholder="Notizen zur Buchung..."
              value={editedNotizen}
              onChange={e => setEditedNotizen(e.target.value)}
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
            >
              Zurück
            </Button>
            <Button
              onClick={handleProceedToConfirm}
              disabled={!hasAnyChange}
            >
              Änderungen prüfen
              <IconArrowRight size={15} stroke={2} className="ml-1.5" />
            </Button>
            {!hasAnyChange && (
              <p className="w-full text-xs text-muted-foreground">
                Nimm mindestens eine Änderung vor, um fortzufahren.
              </p>
            )}
          </div>

          {/* Stornieren confirm dialog */}
          <ConfirmDialog
            open={storniereDialogOpen}
            title="Buchung stornieren"
            description="Möchtest du diese Buchung wirklich stornieren? Diese Aktion kann nicht rückgängig gemacht werden."
            onConfirm={confirmStornieren}
            onClose={() => {
              setStorniereDialogOpen(false);
              setPendingStorniereKey(null);
            }}
          />
        </div>
      )}

      {/* ── STEP 3: Bestätigen ── */}
      {currentStep === 3 && selectedBuchung && !saveSuccess && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30">
              <h2 className="font-semibold text-base">Zusammenfassung der Änderungen</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Bitte prüfe die Änderungen, bevor du speicherst.
              </p>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Buchung</p>
                <p className="text-sm font-medium">
                  {selectedBuchung.kundeName || `Buchung #${selectedBuchung.record_id.slice(-4)}`}
                  {selectedBuchung.katzeName ? ` · ${selectedBuchung.katzeName}` : ''}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(selectedBuchung.fields.anreise)} – {formatDate(selectedBuchung.fields.abreise)}
                </p>
              </div>

              {statusChanged && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Statusänderung</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge statusKey={originalStatusKey} label={originalStatusLabel} />
                    <IconArrowRight size={14} className="text-muted-foreground" />
                    <StatusBadge statusKey={newStatusKey!} label={getLabelForKey(newStatusKey!)} />
                  </div>
                </div>
              )}

              {preisChanged && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Gesamtpreis</p>
                  <div className="flex items-center gap-2 flex-wrap text-sm">
                    <span className="line-through text-muted-foreground">
                      €{originalGesamtpreis?.toFixed(2) ?? '–'}
                    </span>
                    <IconArrowRight size={14} className="text-muted-foreground" />
                    <span className="font-semibold">€{parsedEditedPreis?.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {notizenChanged && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Notizen</p>
                  {originalNotizen.trim() && (
                    <p className="text-xs text-muted-foreground line-through mb-0.5">{originalNotizen}</p>
                  )}
                  <p className="text-sm">{editedNotizen.trim() || <em className="text-muted-foreground">Leer</em>}</p>
                </div>
              )}

              {!hasAnyChange && (
                <p className="text-sm text-muted-foreground">Keine Änderungen erkannt.</p>
              )}
            </div>
          </div>

          {saveError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              Fehler: {saveError}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => setCurrentStep(2)} disabled={saving}>
              Zurück
            </Button>
            <Button onClick={handleSave} disabled={saving || !hasAnyChange}>
              {saving ? (
                <>
                  <IconRefresh size={15} stroke={2} className="mr-1.5 animate-spin" />
                  Wird gespeichert...
                </>
              ) : (
                <>
                  <IconCheck size={15} stroke={2} className="mr-1.5" />
                  Speichern
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* ── SUCCESS STATE ── */}
      {currentStep === 3 && saveSuccess && selectedBuchung && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="p-6 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <IconCheck size={22} stroke={2.5} className="text-green-600" />
              </div>
              <div>
                <h2 className="font-semibold text-lg">Buchung aktualisiert!</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Die Änderungen wurden erfolgreich gespeichert.
                </p>
              </div>
            </div>

            <div className="border-t p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Kunde</p>
                <p className="text-sm font-medium">{selectedBuchung.kundeName || '–'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Katze</p>
                <p className="text-sm font-medium">{selectedBuchung.katzeName || '–'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Zeitraum</p>
                <p className="text-sm font-medium">
                  {formatDate(selectedBuchung.fields.anreise)} – {formatDate(selectedBuchung.fields.abreise)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Neuer Status</p>
                <StatusBadge
                  statusKey={newStatusKey ?? selectedBuchung.fields.status?.key}
                  label={newStatusKey ? getLabelForKey(newStatusKey) : selectedBuchung.fields.status?.label}
                />
              </div>
              {preisChanged && (
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Gesamtpreis</p>
                  <p className="text-sm font-medium">€{parsedEditedPreis?.toFixed(2)}</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={handleRestart}>
              <IconRefresh size={15} stroke={2} className="mr-1.5" />
              Weitere Buchung verwalten
            </Button>
            <a href="#/intents/neue-buchung">
              <Button variant="outline">
                Neue Buchung anlegen
              </Button>
            </a>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
