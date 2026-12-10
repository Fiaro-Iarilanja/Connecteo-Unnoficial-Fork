import { COVERAGE_LAYERS, Tech, parseTechnologies } from '@/constants/coverage';
import type { Pylone } from '@/services/pylonesService';
import { useMemo } from 'react';

export type Point = { latitude: number; longitude: number };

export type CoverageZone = {
    tech: Tech;
    color: string;
    radiusKm: number;
    center: Point;       // position du pylône qui couvre (non affiché sur la carte)
    distanceKm: number;  // distance entre le lieu et ce pylône
};

function distanceKm(a: Point, b: Point): number {
    const R = 6371;
    const toRad = (x: number) => (x * Math.PI) / 180;
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Pour un lieu donné (recherche ou clic sur la carte), trouve pour chaque
 * technologie le pylône le plus proche dont le rayon couvre ce lieu.
 * Les pylônes eux-mêmes ne sont jamais affichés : seuls les cercles le sont.
 */
export function useCoverageAround(pylones: Pylone[], point: Point | null) {
    const lat = point?.latitude;
    const lon = point?.longitude;

    return useMemo(() => {
        const empty = { zones: [] as CoverageZone[], technologies: [] as Tech[] };
        if (typeof lat !== 'number' || typeof lon !== 'number' || pylones.length === 0) return empty;

        const here: Point = { latitude: lat, longitude: lon };
        const maxRadius = Math.max(...COVERAGE_LAYERS.map((l) => l.radiusKm));

        // Pré-filtre rapide par rectangle, avant le calcul précis des distances
        const dLat = maxRadius / 111;
        const dLon = maxRadius / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.1));
        const nearby = pylones.filter(
            (p) => Math.abs(p.latitude - lat) <= dLat && Math.abs(p.longitude - lon) <= dLon,
        );

        const best: Partial<Record<Tech, { p: Pylone; d: number }>> = {};
        for (const p of nearby) {
            const techs = parseTechnologies(p.profilTechnologique);
            if (techs.length === 0) continue;
            const d = distanceKm(here, p);
            for (const t of techs) {
                const layer = COVERAGE_LAYERS.find((l) => l.tech === t);
                if (!layer || d > layer.radiusKm) continue; // le lieu doit être dans le rayon
                if (!best[t] || d < best[t]!.d) best[t] = { p, d };
            }
        }

        const zones: CoverageZone[] = COVERAGE_LAYERS
            .filter((l) => best[l.tech])
            .map((l) => ({
                tech: l.tech,
                color: l.color,
                radiusKm: l.radiusKm,
                center: { latitude: best[l.tech]!.p.latitude, longitude: best[l.tech]!.p.longitude },
                distanceKm: best[l.tech]!.d,
            }));

        return { zones, technologies: zones.map((z) => z.tech) };
    }, [pylones, lat, lon]);
}