import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBuchungen } from '@/lib/enrich';
import type { EnrichedBuchungen } from '@/types/enriched';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { BuchungenDialog } from '@/components/dialogs/BuchungenDialog';
import { KatzenDialog } from '@/components/dialogs/KatzenDialog';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconCat,
  IconCalendar, IconUsers, IconCurrencyEuro, IconClipboardList,
  IconChevronRight,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a0dda0639a6b1f95f80b0a5';
const REPAIR_ENDPOINT = '/claude/build/repair';

type BuchungStatus = 'angefragt' | 'bestaetigt' | 'eingecheckt' | 'ausgecheckt' | 'storniert';

const STATUS_COLUMNS: { key: BuchungStatus; label: string; color: string; badgeClass: string }[] = [
  { key: 'angefragt', label: 'Angefragt', color: 'bg-amber-50 border-amber-200', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
  { key: 'bestaetigt', label: 'Bestätigt', color: 'bg-blue-50 border-blue-200', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  { key: 'eingecheckt', label: 'Eingecheckt', color: 'bg-green-50 border-green-200', badgeClass: 'bg-green-100 text-green-800 border-green-200' },
  { key: 'ausgecheckt', label: 'Ausgecheckt', color: 'bg-slate-50 border-slate-200', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
];

export default function DashboardOverview() {
  const {
    kunden, katzen, zusatzleistungen, buchungen,
    kundenMap, katzenMap, zusatzleistungenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBuchungen = enrichBuchungen(buchungen, { kundenMap, katzenMap, zusatzleistungenMap });

  // Dialog state
  const [buchungDialog, setBuchungDialog] = useState(false);
  const [editBuchung, setEditBuchung] = useState<EnrichedBuchungen | null>(null);
  const [deleteBuchung, setDeleteBuchung] = useState<EnrichedBuchungen | null>(null);
  const [katzeDialog, setKatzeDialog] = useState(false);
  const [kundeDialog, setKundeDialog] = useState(false);

  // Preselected status for new bookings from column button
  const [preselectedStatus, setPreselectedStatus] = useState<BuchungStatus | null>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // KPIs
  const activeBookings = enrichedBuchungen.filter(b =>
    b.fields.status?.key === 'eingecheckt'
  );
  const pendingBookings = enrichedBuchungen.filter(b =>
    b.fields.status?.key === 'angefragt' || b.fields.status?.key === 'bestaetigt'
  );
  const revenueTotal = buchungen.reduce((sum, b) => sum + (b.fields.gesamtpreis ?? 0), 0);

  // Arrivals today
  const arrivalsToday = enrichedBuchungen.filter(b => b.fields.anreise === today);
  // Departures today
  const departuresToday = enrichedBuchungen.filter(b => b.fields.abreise === today);

  // Kanban columns (exclude storniert from main board)
  const columns = useMemo(() =>
    STATUS_COLUMNS.map(col => ({
      ...col,
      items: enrichedBuchungen.filter(b => b.fields.status?.key === col.key),
    })),
    [enrichedBuchungen]
  );

  const handleDeleteConfirm = async () => {
    if (!deleteBuchung) return;
    await LivingAppsService.deleteBuchungenEntry(deleteBuchung.record_id);
    setDeleteBuchung(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Intent Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/neue-buchung" className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 no-underline">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <IconPlus size={16} className="text-primary shrink-0" />
              <span className="font-semibold text-sm text-foreground">Neue Buchung anlegen</span>
            </div>
            <p className="text-xs text-muted-foreground truncate">Kunde auswählen → Katze → Aufenthalt konfigurieren → Buchung erstellen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
        <a href="#/intents/buchung-verwalten" className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 no-underline">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <IconPencil size={16} className="text-primary shrink-0" />
              <span className="font-semibold text-sm text-foreground">Buchung verwalten</span>
            </div>
            <p className="text-xs text-muted-foreground truncate">Buchung auswählen → Status aktualisieren → Check-in / Check-out / Stornierung</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Katzenpension</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {new Date().toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setKundeDialog(true)}>
            <IconUsers size={14} className="mr-1 shrink-0" />
            <span className="hidden sm:inline">Neuer Kunde</span>
            <span className="sm:hidden">Kunde</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setKatzeDialog(true)}>
            <IconCat size={14} className="mr-1 shrink-0" />
            <span className="hidden sm:inline">Neue Katze</span>
            <span className="sm:hidden">Katze</span>
          </Button>
          <Button size="sm" onClick={() => { setPreselectedStatus(null); setEditBuchung(null); setBuchungDialog(true); }}>
            <IconPlus size={14} className="mr-1 shrink-0" />
            Neue Buchung
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Aktuelle Gäste"
          value={String(activeBookings.length)}
          description="Eingecheckt"
          icon={<IconCat size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Offene Buchungen"
          value={String(pendingBookings.length)}
          description="Angefragt & bestätigt"
          icon={<IconClipboardList size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Umsatz gesamt"
          value={revenueTotal > 0 ? formatCurrency(revenueTotal) : '—'}
          description="Alle Buchungen"
          icon={<IconCurrencyEuro size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Kunden"
          value={String(kunden.length)}
          description={`${katzen.length} Katzen registriert`}
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Today alerts */}
      {(arrivalsToday.length > 0 || departuresToday.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {arrivalsToday.length > 0 && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <IconCalendar size={16} className="text-green-700 shrink-0" />
                <span className="font-semibold text-green-800 text-sm">Anreisen heute ({arrivalsToday.length})</span>
              </div>
              <div className="space-y-1.5">
                {arrivalsToday.map(b => (
                  <div key={b.record_id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-green-900 truncate block">{b.katzeName || '—'}</span>
                      <span className="text-xs text-green-700 truncate block">{b.kundeName || '—'}</span>
                    </div>
                    <IconChevronRight size={14} className="text-green-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
          {departuresToday.length > 0 && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <IconCalendar size={16} className="text-orange-700 shrink-0" />
                <span className="font-semibold text-orange-800 text-sm">Abreisen heute ({departuresToday.length})</span>
              </div>
              <div className="space-y-1.5">
                {departuresToday.map(b => (
                  <div key={b.record_id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-orange-900 truncate block">{b.katzeName || '—'}</span>
                      <span className="text-xs text-orange-700 truncate block">{b.kundeName || '—'}</span>
                    </div>
                    <IconChevronRight size={14} className="text-orange-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Kanban Board */}
      <div>
        <h2 className="text-base font-semibold text-foreground mb-3">Buchungsübersicht</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 overflow-x-auto">
          {columns.map(col => (
            <div key={col.key} className={`rounded-2xl border ${col.color} flex flex-col min-h-[200px]`}>
              {/* Column header */}
              <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-foreground">{col.label}</span>
                  <span className="text-xs font-medium text-muted-foreground bg-white/70 rounded-full px-1.5 py-0.5 border border-border/50">
                    {col.items.length}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setPreselectedStatus(col.key);
                    setEditBuchung(null);
                    setBuchungDialog(true);
                  }}
                  className="p-1 rounded-lg hover:bg-black/5 transition-colors text-muted-foreground hover:text-foreground"
                  title={`Neue ${col.label} Buchung`}
                >
                  <IconPlus size={14} />
                </button>
              </div>

              {/* Cards */}
              <div className="flex flex-col gap-2 px-3 pb-3 flex-1">
                {col.items.length === 0 && (
                  <div className="flex items-center justify-center py-8 text-muted-foreground text-xs">
                    Keine Buchungen
                  </div>
                )}
                {col.items.map(b => (
                  <BookingCard
                    key={b.record_id}
                    booking={b}
                    badgeClass={col.badgeClass}
                    onEdit={() => { setEditBuchung(b); setBuchungDialog(true); }}
                    onDelete={() => setDeleteBuchung(b)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dialogs */}
      <BuchungenDialog
        open={buchungDialog}
        onClose={() => { setBuchungDialog(false); setEditBuchung(null); setPreselectedStatus(null); }}
        onSubmit={async (fields) => {
          if (editBuchung) {
            await LivingAppsService.updateBuchungenEntry(editBuchung.record_id, fields);
          } else {
            await LivingAppsService.createBuchungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editBuchung ? {
          ...editBuchung.fields,
          ...(preselectedStatus ? {} : {}),
        } : preselectedStatus ? { status: { key: preselectedStatus, label: STATUS_COLUMNS.find(c => c.key === preselectedStatus)?.label ?? preselectedStatus } } : undefined}
        kundenList={kunden}
        katzenList={katzen}
        zusatzleistungenList={zusatzleistungen}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
      />

      <KatzenDialog
        open={katzeDialog}
        onClose={() => setKatzeDialog(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createKatzenEntry(fields);
          fetchAll();
        }}
        defaultValues={undefined}
        kundenList={kunden}
        enablePhotoScan={AI_PHOTO_SCAN['Katzen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Katzen']}
      />

      <KundenDialog
        open={kundeDialog}
        onClose={() => setKundeDialog(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createKundenEntry(fields);
          fetchAll();
        }}
        defaultValues={undefined}
        enablePhotoScan={AI_PHOTO_SCAN['Kunden']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Kunden']}
      />

      <ConfirmDialog
        open={!!deleteBuchung}
        title="Buchung löschen"
        description={`Buchung von ${deleteBuchung?.kundeName || '—'} wirklich löschen?`}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteBuchung(null)}
      />
    </div>
  );
}

interface BookingCardProps {
  booking: EnrichedBuchungen;
  badgeClass: string;
  onEdit: () => void;
  onDelete: () => void;
}

function BookingCard({ booking, badgeClass, onEdit, onDelete }: BookingCardProps) {
  const nights = useMemo(() => {
    if (!booking.fields.anreise || !booking.fields.abreise) return null;
    const a = new Date(booking.fields.anreise);
    const b = new Date(booking.fields.abreise);
    const diff = Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : null;
  }, [booking.fields.anreise, booking.fields.abreise]);

  return (
    <div className="bg-white rounded-xl border border-border/60 p-3 shadow-sm hover:shadow-md transition-shadow">
      {/* Cat name + status */}
      <div className="flex items-start justify-between gap-1 mb-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <IconCat size={14} className="text-muted-foreground shrink-0" />
            <span className="font-semibold text-sm text-foreground truncate">
              {booking.katzeName || '—'}
            </span>
          </div>
          <span className="text-xs text-muted-foreground truncate block mt-0.5">
            {booking.kundeName || '—'}
          </span>
        </div>
        {booking.fields.unterkunftstyp?.label && (
          <Badge variant="outline" className={`text-xs shrink-0 border ${badgeClass}`}>
            {booking.fields.unterkunftstyp.label}
          </Badge>
        )}
      </div>

      {/* Dates */}
      {(booking.fields.anreise || booking.fields.abreise) && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
          <IconCalendar size={11} className="shrink-0" />
          <span className="truncate">
            {formatDate(booking.fields.anreise)} – {formatDate(booking.fields.abreise)}
            {nights !== null && <span className="ml-1 text-muted-foreground/70">({nights} Nächte)</span>}
          </span>
        </div>
      )}

      {/* Price */}
      {booking.fields.gesamtpreis != null && (
        <div className="text-sm font-semibold text-foreground mb-2">
          {formatCurrency(booking.fields.gesamtpreis)}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1.5 pt-1 border-t border-border/40">
        <button
          onClick={onEdit}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-accent transition-colors"
        >
          <IconPencil size={12} className="shrink-0" />
          Bearbeiten
        </button>
        <button
          onClick={onDelete}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive px-2 py-1 rounded-lg hover:bg-destructive/10 transition-colors ml-auto"
        >
          <IconTrash size={12} className="shrink-0" />
          Löschen
        </button>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}

// Utility — used to suppress unused import warning for createRecordUrl
void createRecordUrl;
void APP_IDS;
