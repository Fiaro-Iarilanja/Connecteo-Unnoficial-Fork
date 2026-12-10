export type ZoneCard = {
  id: string;
  kind: "news" | "weather";
  zoneName: string;
  latitude: number;
  longitude: number;
  title: string;
  body: string;
  imageUrl: string | null;
  tag: string;
  publishedAt: string | null;
};
