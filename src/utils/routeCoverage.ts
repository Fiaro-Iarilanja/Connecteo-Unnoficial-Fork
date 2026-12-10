import { COVERAGE_LAYERS, parseTechnologies, Tech } from '@/constants/coverage';
import { Pylone } from '@/services/pylonesService';

type Coord = { latitude: number; longitude: number };

function distanceKm(a: Coord, b: Coord): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) *
      Math.cos((b.latitude * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function techAtPoint(point: Coord, pylones: Pylone[]): Tech | null {
  const byBestFirst = [...COVERAGE_LAYERS].reverse();
  for (const layer of byBestFirst) {
    for (const p of pylones) {
      if (!parseTechnologies(p.profilTechnologique).includes(layer.tech)) continue;
      if (distanceKm(point, { latitude: p.latitude, longitude: p.longitude }) <= layer.radiusKm) {
        return layer.tech;
      }
    }
  }
  return null;
}

export type RouteSegment = {
  tech: Tech | 'none';
  coordinates: Coord[];
};

function pylonesNearRoute(route: Coord[], pylones: Pylone[], marginKm = 12): Pylone[] {
  const lats = route.map((c) => c.latitude);
  const lons = route.map((c) => c.longitude);
  const marginDeg = marginKm / 111;
  const minLat = Math.min(...lats) - marginDeg;
  const maxLat = Math.max(...lats) + marginDeg;
  const minLon = Math.min(...lons) - marginDeg;
  const maxLon = Math.max(...lons) + marginDeg;

  return pylones.filter(
    (p) => p.latitude >= minLat && p.latitude <= maxLat && p.longitude >= minLon && p.longitude <= maxLon,
  );
}

export function segmentRouteByCoverage(route: Coord[], allPylones: Pylone[]): RouteSegment[] {
  if (route.length === 0) return [];
  const nearby = pylonesNearRoute(route, allPylones);

  const segments: RouteSegment[] = [];
  let currentTech: Tech | 'none' = techAtPoint(route[0], nearby) ?? 'none';
  let buffer: Coord[] = [route[0]];

  for (let i = 1; i < route.length; i++) {
    const tech = techAtPoint(route[i], nearby) ?? 'none';
    if (tech !== currentTech) {
      buffer.push(route[i]);
      segments.push({ tech: currentTech, coordinates: buffer });
      currentTech = tech;
      buffer = [route[i]];
    } else {
      buffer.push(route[i]);
    }
  }
  if (buffer.length > 1) segments.push({ tech: currentTech, coordinates: buffer });
  return segments;
}