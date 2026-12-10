import { signalCoverageSupabase } from './supabase';

export type Pylone = {
    id: string;                    // code_pylone
    latitude: number;
    longitude: number;
    profilTechnologique: string | null;
    codeOperateur: string | null;
    sourceEnergie: string | null;
    nomDistrict: string | null;
    nomRegion: string | null;
    nomSite: string | null;
};

const COLUMNS =
    'code_pylone, lat, lon, profil_technologique, code_operateur, source_energie, nom_district, nom_region, nom_site';

const PAGE_SIZE = 1000; // limite par défaut de Supabase

export async function fetchAllPylones(): Promise<Pylone[]> {
    const all: Pylone[] = [];
    let from = 0;

    while (true) {
        const { data, error } = await signalCoverageSupabase
            .from('pylones')
            .select(COLUMNS)
            .not('lat', 'is', null)
            .not('lon', 'is', null)
            .order('code_pylone', { ascending: true }) // ordre stable, indispensable pour paginer
            .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;

        const rows = data ?? [];
        for (const r of rows) {
            all.push({
                id: r.code_pylone,
                latitude: Number(r.lat),
                longitude: Number(r.lon),
                profilTechnologique: r.profil_technologique,
                codeOperateur: r.code_operateur,
                sourceEnergie: r.source_energie,
                nomDistrict: r.nom_district,
                nomRegion: r.nom_region,
                nomSite: r.nom_site,
            });
        }

        if (rows.length < PAGE_SIZE) break; // dernière page
        from += PAGE_SIZE;
    }

    return all;
}