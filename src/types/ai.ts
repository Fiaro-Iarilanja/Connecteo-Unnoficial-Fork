export type PlaceSuggestion = {
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  address?: string;
};

export type ExternalLink = {
  title: string;
  url: string;
  description?: string;
};

export type AIMessage = {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
  places?: PlaceSuggestion[];
  externalLinks?: ExternalLink[];
  provider?: "gemini" | "openai" | "grok" | "local";
};

export type AIProvider = "gemini" | "openai" | "grok" | "local";

export type AIResponse = {
  text: string;
  places: PlaceSuggestion[];
  externalLinks: ExternalLink[];
  provider: AIProvider;
};
