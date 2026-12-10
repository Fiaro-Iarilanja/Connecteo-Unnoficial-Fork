import { MADAGASCAR_ZONE } from "../constants/madagascarZone";
import { supabase } from "../lib/supabase";
import { ZoneCard } from "../types/zoneCard";

const NEWS_LIMIT = 4;
const CACHE_TTL_MS = 30 * 60 * 1000;

type ZoneCardRow = {
  id: string;
  kind: "news" | "weather";
  zone_name: string;
  latitude: number;
  longitude: number;
  title: string;
  body: string;
  image_url: string | null;
  tag: string;
  published_at: string | null;
  updated_at: string | null;
};

export async function loadZoneCards(): Promise<ZoneCard[]> {
  const cached = await readCached();
  if (cached.cards.length > 0 && cached.fresh) return cached.cards;

  const live = await fetchLive();
  if (live.length === 0) return cached.cards;

  await persist(live);
  return live;
}

async function fetchLive(): Promise<ZoneCard[]> {
  const [newsResult, weatherResult, imageResult] = await Promise.allSettled([
    fetchNews(),
    fetchWeather(),
    fetchZoneImage(),
  ]);

  const zoneImage = imageResult.status === "fulfilled" ? imageResult.value : null;
  const news =
    newsResult.status === "fulfilled"
      ? newsResult.value.map((card) => ({ ...card, imageUrl: card.imageUrl ?? zoneImage }))
      : [];
  const weather = weatherResult.status === "fulfilled" ? [weatherResult.value] : [];
  return [...weather, ...news];
}

async function fetchNews(): Promise<ZoneCard[]> {
  const query = encodeURIComponent(MADAGASCAR_ZONE.newsQuery);
  const url = `https://news.google.com/rss/search?q=${query}&hl=fr&gl=MG&ceid=MG:fr`;
  const xml = await fetchText(url);
  const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

  return items.slice(0, NEWS_LIMIT).map((item) => {
    const source = tagText(item, "source") || "Actualité";
    const link = tagText(item, "link");
    const title = headline(tagText(item, "title"), source);
    const publishedAt = toIso(tagText(item, "pubDate"));

    return {
      id: `news:${stableId(link || title)}`,
      kind: "news" as const,
      zoneName: MADAGASCAR_ZONE.name,
      latitude: MADAGASCAR_ZONE.latitude,
      longitude: MADAGASCAR_ZONE.longitude,
      title,
      body: `${source} · ${MADAGASCAR_ZONE.name}, ${MADAGASCAR_ZONE.country}`,
      imageUrl: imageFromItem(item),
      tag: source.slice(0, 22),
      publishedAt,
    };
  }).filter((card) => card.title.length > 0);
}

async function fetchWeather(): Promise<ZoneCard> {
  const { latitude, longitude, name } = MADAGASCAR_ZONE;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,weather_code&timezone=Indian%2FAntananarivo`;
  const data = await fetchJson<{
    current?: { temperature_2m?: number; weather_code?: number; time?: string };
  }>(url);

  const temperature = data.current?.temperature_2m;
  const code = data.current?.weather_code ?? 0;
  if (typeof temperature !== "number") throw new Error("Météo indisponible");

  const rounded = Math.round(temperature);
  return {
    id: `weather:${name.toLowerCase()}`,
    kind: "weather",
    zoneName: name,
    latitude,
    longitude,
    title: `${rounded}° à ${name}`,
    body: weatherLabel(code),
    imageUrl: weatherIcon(code),
    tag: "Météo",
    publishedAt: new Date().toISOString(),
  };
}

async function fetchZoneImage(): Promise<string | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(MADAGASCAR_ZONE.name)}`;
  const data = await fetchJson<{ thumbnail?: { source?: string } }>(url);
  return data.thumbnail?.source ?? null;
}

async function persist(cards: ZoneCard[]) {
  if (!supabase || cards.length === 0) return;

  const rows = cards.map(toRow);
  const ids = rows.map((row) => row.id);
  const { error: upsertError } = await supabase.from("zone_cards").upsert(rows, { onConflict: "id" });
  if (upsertError) {
    const missingTable = upsertError.code === "PGRST205";
    console.warn(
      missingTable
        ? "Table zone_cards absente : exécute supabase/zone_cards.sql dans Supabase."
        : `zone_cards upsert: ${upsertError.message}`,
    );
    return;
  }

  const { error: deleteError } = await supabase
    .from("zone_cards")
    .delete()
    .eq("zone_name", MADAGASCAR_ZONE.name)
    .not("id", "in", `(${ids.join(",")})`);
  if (deleteError) console.warn("zone_cards cleanup:", deleteError.message);
}

async function readCached(): Promise<{ cards: ZoneCard[]; fresh: boolean }> {
  if (!supabase) return { cards: [], fresh: false };

  const { data, error } = await supabase
    .from("zone_cards")
    .select("id, kind, zone_name, latitude, longitude, title, body, image_url, tag, published_at, updated_at")
    .eq("zone_name", MADAGASCAR_ZONE.name);

  if (error || !data || data.length === 0) return { cards: [], fresh: false };

  const rows = data as ZoneCardRow[];
  const oldest = Math.min(
    ...rows.map((row) => {
      const time = row.updated_at ? new Date(row.updated_at).getTime() : 0;
      return Number.isNaN(time) ? 0 : time;
    }),
  );

  return {
    cards: rows.map(fromRow).sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "weather" ? -1 : 1;
      return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
    }),
    fresh: Date.now() - oldest < CACHE_TTL_MS,
  };
}

function toRow(card: ZoneCard) {
  return {
    id: card.id,
    kind: card.kind,
    zone_name: card.zoneName,
    latitude: card.latitude,
    longitude: card.longitude,
    title: card.title,
    body: card.body,
    image_url: card.imageUrl,
    tag: card.tag,
    published_at: card.publishedAt,
    updated_at: new Date().toISOString(),
  };
}

function fromRow(row: ZoneCardRow): ZoneCard {
  return {
    id: row.id,
    kind: row.kind,
    zoneName: row.zone_name,
    latitude: row.latitude,
    longitude: row.longitude,
    title: row.title,
    body: row.body,
    imageUrl: row.image_url,
    tag: row.tag,
    publishedAt: row.published_at,
  };
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

function tagText(block: string, name: string): string {
  const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return match ? decodeXml(match[1]) : "";
}

function imageFromItem(block: string): string | null {
  const media = block.match(/<media:content[^>]*url="([^"]+)"/);
  if (media) return decodeXml(media[1]);
  const image = block.match(/<img[^>]*src="([^"]+)"/);
  return image ? decodeXml(image[1]) : null;
}

function headline(title: string, source: string): string {
  const suffix = ` - ${source}`;
  const value = title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
  return value.replace(/\s+/g, " ").trim();
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

function toIso(pubDate: string): string | null {
  const date = new Date(pubDate);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function stableId(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function weatherLabel(code: number): string {
  if (code === 0) return "Ciel dégagé";
  if (code <= 3) return "Peu nuageux";
  if (code <= 48) return "Brouillard";
  if (code <= 57) return "Bruine";
  if (code <= 67) return "Pluie";
  if (code <= 77) return "Neige";
  if (code <= 82) return "Averses";
  if (code <= 86) return "Averses de neige";
  return "Orage";
}

function weatherIcon(code: number): string {
  const icon =
    code === 0 ? "01d" :
    code === 1 ? "02d" :
    code === 2 ? "03d" :
    code === 3 ? "04d" :
    code <= 48 ? "50d" :
    code <= 57 ? "09d" :
    code <= 67 ? "10d" :
    code <= 77 ? "13d" :
    code <= 82 ? "09d" :
    code <= 86 ? "13d" :
    "11d";
  return `https://openweathermap.org/img/wn/${icon}@2x.png`;
}
