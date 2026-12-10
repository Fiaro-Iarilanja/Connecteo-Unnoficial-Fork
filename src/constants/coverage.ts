// Configuration de la couverture réseau.
// Les rayons sont des ESTIMATIONS, modifiables ici sans toucher au reste du code.

export type Tech = '2G' | '3G' | '4G' | '5G';

export type CoverageLayer = {
    tech: Tech;
    radiusKm: number;
    color: string;
};

// Ordre = du plus grand au plus petit rayon, pour que les petits cercles
// restent visibles par-dessus les grands.
export const COVERAGE_LAYERS: CoverageLayer[] = [
    { tech: '2G', radiusKm: 10, color: '#E53935' }, // rouge
    { tech: '3G', radiusKm: 5, color: '#43A047' },  // vert
    { tech: '4G', radiusKm: 3, color: '#1E88E5' },  // bleu
    { tech: '5G', radiusKm: 1, color: '#FDD835' },  // jaune
];

// Opacité du remplissage (hex) : plus petit = plus transparent
export const COVERAGE_FILL_ALPHA = '33';

// Zoom conseillé pour voir les cercles en entier autour d'un lieu
export const COVERAGE_FIT_DELTA = 0.25;

// "2G-3G-4G" -> ['2G', '3G', '4G']  (WIMAX, BLR, etc. sont ignorés)
export function parseTechnologies(profil: string | null | undefined): Tech[] {
    if (!profil) return [];
    const valid: Tech[] = ['2G', '3G', '4G', '5G'];
    return profil
        .toUpperCase()
        .split('-')
        .map((t) => t.trim())
        .filter((t): t is Tech => (valid as string[]).includes(t));
}