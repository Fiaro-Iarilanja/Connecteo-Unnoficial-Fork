import { fetchAllPylones, Pylone } from '@/services/pylonesService';
import { useEffect, useMemo, useState } from 'react';
import type { Region } from 'react-native-maps';

export function usePylones() {
    const [pylones, setPylones] = useState<Pylone[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        fetchAllPylones()
            .then((result) => {
                if (cancelled) return;
                setPylones(result);

                // --- LOG DE TEST (à retirer plus tard) ---
                const parOperateur: Record<string, number> = {};
                result.forEach((p) => {
                    const op = p.codeOperateur ?? 'INCONNU';
                    parOperateur[op] = (parOperateur[op] ?? 0) + 1;
                });
                console.log('[pylones] total chargé :', result.length);
                console.log('[pylones] par opérateur :', parOperateur);
                console.log('[pylones] exemple :', result[0]);
            })
            .catch((e) => {
                if (cancelled) return;
                console.error('[pylones] erreur :', e);
                setError(e?.message ?? 'Erreur de chargement');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => { cancelled = true; };
    }, []);

    return { pylones, loading, error };
}

const MAX_DELTA = 2;       // au-delà (zoom trop large) : aucun pylône affiché
const MAX_MARKERS = 200;   // plafond pour rester fluide

export function useVisiblePylones(pylones: Pylone[], region: Region | null): Pylone[] {
    return useMemo(() => {
        if (!region || pylones.length === 0) return [];
        if (region.latitudeDelta > MAX_DELTA) return [];

        const marge = 1.1; // petite marge autour de l'écran
        const halfLat = (region.latitudeDelta / 2) * marge;
        const halfLon = (region.longitudeDelta / 2) * marge;

        const inView = pylones.filter(
            (p) =>
                Math.abs(p.latitude - region.latitude) <= halfLat &&
                Math.abs(p.longitude - region.longitude) <= halfLon,
        );
        if (inView.length <= MAX_MARKERS) return inView;

        // Trop nombreux : on garde ceux les plus proches du centre de l'écran
        return inView
            .map((p) => ({
                p,
                d: (p.latitude - region.latitude) ** 2 + (p.longitude - region.longitude) ** 2,
            }))
            .sort((a, b) => a.d - b.d)
            .slice(0, MAX_MARKERS)
            .map((x) => x.p);
    }, [pylones, region]);
}