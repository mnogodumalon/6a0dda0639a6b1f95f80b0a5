import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Kunden, Katzen, Zusatzleistungen, Buchungen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [katzen, setKatzen] = useState<Katzen[]>([]);
  const [zusatzleistungen, setZusatzleistungen] = useState<Zusatzleistungen[]>([]);
  const [buchungen, setBuchungen] = useState<Buchungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [kundenData, katzenData, zusatzleistungenData, buchungenData] = await Promise.all([
        LivingAppsService.getKunden(),
        LivingAppsService.getKatzen(),
        LivingAppsService.getZusatzleistungen(),
        LivingAppsService.getBuchungen(),
      ]);
      setKunden(kundenData);
      setKatzen(katzenData);
      setZusatzleistungen(zusatzleistungenData);
      setBuchungen(buchungenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [kundenData, katzenData, zusatzleistungenData, buchungenData] = await Promise.all([
          LivingAppsService.getKunden(),
          LivingAppsService.getKatzen(),
          LivingAppsService.getZusatzleistungen(),
          LivingAppsService.getBuchungen(),
        ]);
        setKunden(kundenData);
        setKatzen(katzenData);
        setZusatzleistungen(zusatzleistungenData);
        setBuchungen(buchungenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const kundenMap = useMemo(() => {
    const m = new Map<string, Kunden>();
    kunden.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kunden]);

  const katzenMap = useMemo(() => {
    const m = new Map<string, Katzen>();
    katzen.forEach(r => m.set(r.record_id, r));
    return m;
  }, [katzen]);

  const zusatzleistungenMap = useMemo(() => {
    const m = new Map<string, Zusatzleistungen>();
    zusatzleistungen.forEach(r => m.set(r.record_id, r));
    return m;
  }, [zusatzleistungen]);

  return { kunden, setKunden, katzen, setKatzen, zusatzleistungen, setZusatzleistungen, buchungen, setBuchungen, loading, error, fetchAll, kundenMap, katzenMap, zusatzleistungenMap };
}