import { AIMessage, AIProvider, AIResponse, ExternalLink, PlaceSuggestion } from "../types/ai";

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || "";
const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || "";
const GROK_API_KEY = process.env.EXPO_PUBLIC_GROK_API_KEY || "";

const SYSTEM_PROMPT = `Tu es l'Assistant IA de Connecteo, une application mobile d'entraide, de cartographie et de sécurité connectée et hors-réseau (notamment à Madagascar et dans les zones à couverture variable).
Ton rôle :
1. Être chaleureux, direct, utile et centré sur l'utilisateur.
2. Si l'utilisateur recherche un lieu, service ou commerce (pharmacie, hôpital, poste, restaurant, hôtel, etc.) :
   - Explique brièvement ce que tu as trouvé.
   - Fournis des lieux suggérés avec leur nom, une brève description et leurs coordonnées géographiques approximatives (ex: Antananarivo latitude ~ -18.91, longitude ~ 47.52).
3. Si la demande de l'utilisateur ne correspond pas directement au périmètre de Connecteo ou dépasse les services de l'application :
   - Explique poliment ce que l'application permet de faire et ce qu'elle ne couvre pas.
   - Fournis des liens externes (ex: recherche Google avec requête ciblée, sites d'information, etc.) pour qu'il puisse continuer sa démarche sans être bloqué.
4. À la fin de ta réponse, ajoute TOUJOURS un bloc JSON valide au format exact suivant pour alimenter l'interface :
\`\`\`json
{
  "places": [
    {
      "name": "Nom du lieu",
      "description": "Courte description",
      "latitude": -18.9100,
      "longitude": 47.5255,
      "address": "Quartier ou Ville"
    }
  ],
  "externalLinks": [
    {
      "title": "Titre du lien",
      "url": "https://www.google.com/search?q=...",
      "description": "Pourquoi ce lien est utile"
    }
  ]
}
\`\`\`
S'il n'y a pas de lieu, laisse "places": []. S'il n'y a pas de lien externe, laisse "externalLinks": [].`;

/**
 * Nettoie le texte en séparant la réponse textuelle et le JSON des actions
 */
function parseAIOutput(rawText: string, provider: AIProvider): AIResponse {
  let text = rawText.trim();
  let places: PlaceSuggestion[] = [];
  let externalLinks: ExternalLink[] = [];

  const jsonMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/);
  if (jsonMatch && jsonMatch[1]) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (Array.isArray(parsed.places)) places = parsed.places;
      if (Array.isArray(parsed.externalLinks)) externalLinks = parsed.externalLinks;
      text = text.replace(/```json[\s\S]*?```/, "").trim();
    } catch {
      // JSON malformé, on garde le texte brut
    }
  }

  return { text, places, externalLinks, provider };
}

const GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-flash-lite-latest",
];

/**
 * Appel Google Gemini avec bascule intelligente en cas de pic de charge (503), quota (429) ou modèle déprécié (404)
 */
async function callGemini(query: string, history: AIMessage[]): Promise<AIResponse> {
  if (!GEMINI_API_KEY) throw new Error("GEMINI_KEY_MISSING");

  const contents = [
    ...history.slice(-4).map((msg) => ({
      role: msg.sender === "user" ? "user" : "model",
      parts: [{ text: msg.text }],
    })),
    { role: "user", parts: [{ text: query }] },
  ];

  let lastError: Error | null = null;

  for (const model of GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
      
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`Gemini error (${response.status}) [${model}]: ${errBody}`);
      }

      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const textParts = parts.filter((p: any) => p.text && !p.thought);
      const rawText =
        textParts.map((p: any) => p.text).join("\n") ||
        parts[parts.length - 1]?.text ||
        "Désolé, aucune réponse générée.";

      return parseAIOutput(rawText, "gemini");
    } catch (err: any) {
      lastError = err;
      // En cas de 503 (haute demande/surcharge temporaire), 429 ou 404, tenter immédiatement le modèle suivant
      console.warn(`[AI] Modèle Gemini ${model} indisponible, essai immédiat du modèle de secours suivant...`);
      continue;
    }
  }

  throw lastError || new Error("Aucun modèle Gemini disponible.");
}

/**
 * Appel OpenAI (gpt-4o-mini)
 */
async function callOpenAI(query: string, history: AIMessage[]): Promise<AIResponse> {
  if (!OPENAI_API_KEY) throw new Error("OPENAI_KEY_MISSING");

  const url = "https://api.openai.com/v1/chat/completions";
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.slice(-4).map((msg) => ({
      role: msg.sender === "user" ? "user" : "assistant",
      content: msg.text,
    })),
    { role: "user", content: query },
  ];

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`OpenAI error (${response.status}): ${errBody}`);
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content || "Désolé, aucune réponse générée.";
  return parseAIOutput(rawText, "openai");
}

/** Appel xAI Grok via l'API compatible OpenAI. */
async function callGrok(query: string, history: AIMessage[]): Promise<AIResponse> {
  if (!GROK_API_KEY) throw new Error("GROK_KEY_MISSING");

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.slice(-4).map((msg) => ({
      role: msg.sender === "user" ? "user" : "assistant",
      content: msg.text,
    })),
    { role: "user", content: query },
  ];

  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROK_API_KEY}`,
    },
    body: JSON.stringify({
      model: "grok-3-mini",
      messages,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Grok error (${response.status}): ${errBody}`);
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content;
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error("Grok returned an empty response");
  }

  return parseAIOutput(rawText, "grok");
}

/**
 * Moteur intelligent local / simulé en cas d'absence de clé ou de panne réseau
 */
function localSmartFallback(query: string): AIResponse {
  const q = query.toLowerCase();

  // 1. Santé / Pharmacies / Hôpitaux
  if (q.includes("pharmacie") || q.includes("médicament") || q.includes("soin")) {
    return {
      text: "Voici les pharmacies recommandées à proximité. Vous pouvez cliquer sur un lieu pour le visualiser directement sur la carte de Connecteo.",
      places: [
        {
          name: "Pharmacie Principale",
          description: "Pharmacie ouverte 7j/7 avec service de garde.",
          latitude: -18.9137,
          longitude: 47.5256,
          address: "Analakely, Antananarivo",
        },
        {
          name: "Pharmacie Métropole",
          description: "Large stock de médicaments et produits d'urgence.",
          latitude: -18.9112,
          longitude: 47.5284,
          address: "Antaninarenina, Antananarivo",
        },
      ],
      externalLinks: [
        {
          title: "Annuaire des pharmacies de garde",
          url: `https://www.google.com/search?q=${encodeURIComponent("pharmacie de garde Antananarivo")}`,
          description: "Consulter la liste complète des gardes hebdomadaires",
        },
      ],
      provider: "local",
    };
  }

  // 2. Urgence / Hôpital / Clinique
  if (q.includes("hôpital") || q.includes("hopital") || q.includes("urgence") || q.includes("docteur") || q.includes("sos")) {
    return {
      text: "Pour toute urgence vitale, utilisez également le mode SOS de l'application. Voici les centres hospitaliers accessibles :",
      places: [
        {
          name: "CHU Joseph Ravoahangy Andrianavalona (HJRA)",
          description: "Centre Hospitalier Universitaire - Urgences 24h/24.",
          latitude: -18.9175,
          longitude: 47.5186,
          address: "Ampefiloha, Antananarivo",
        },
        {
          name: "Hôpital Militaire Soavinandriana (CENHOSOA)",
          description: "Service médical complet et plateau technique d'urgence.",
          latitude: -18.8988,
          longitude: 47.5451,
          address: "Soavinandriana, Antananarivo",
        },
      ],
      externalLinks: [
        {
          title: "Numéros d'urgence nationaux (117 / 118)",
          url: "https://www.google.com/search?q=numeros+urgence+madagascar",
          description: "Consulter les contacts officiels de secours",
        },
      ],
      provider: "local",
    };
  }

  // 3. Postes / Services publics / Administratif
  if (q.includes("poste") || q.includes("colis") || q.includes("courrier") || q.includes("banque")) {
    return {
      text: "Voici les points de service disponibles enregistrés dans Connecteo :",
      places: [
        {
          name: "Hôtel des Postes Antaninarenina",
          description: "Bureau de poste central, envois et réceptions de colis.",
          latitude: -18.9125,
          longitude: 47.5235,
          address: "Antaninarenina, Antananarivo",
        },
        {
          name: "Poste Nord Analakely",
          description: "Point relais et distribution postale.",
          latitude: -18.9065,
          longitude: 47.5268,
          address: "Analakely, Antananarivo",
        },
      ],
      externalLinks: [
        {
          title: "Suivi postal en ligne",
          url: "https://www.paositramalagasy.mg",
          description: "Portail officiel de la Paositra Malagasy",
        },
      ],
      provider: "local",
    };
  }

  // 4. Lieux généraux / Hôtels / Restaurants
  if (q.includes("resto") || q.includes("manger") || q.includes("hôtel") || q.includes("hotel") || q.includes("café")) {
    return {
      text: "Voici des établissements populaires situés au centre. Cliquez ci-dessous pour les afficher sur votre carte :",
      places: [
        {
          name: "Café de la Gare",
          description: "Restaurant historique dans la gare Soarano.",
          latitude: -18.9056,
          longitude: 47.5249,
          address: "Gare Soarano, Analakely",
        },
        {
          name: "Hôtel Colbert",
          description: "Hôtel et restaurant au cœur de la haute ville.",
          latitude: -18.9132,
          longitude: 47.5241,
          address: "Antaninarenina, Antananarivo",
        },
      ],
      externalLinks: [
        {
          title: "Guide des restaurants sur Google Maps",
          url: `https://www.google.com/maps/search/${encodeURIComponent(query)}`,
          description: "Voir les avis et horaires détaillés sur Google Maps",
        },
      ],
      provider: "local",
    };
  }

  // 5. Cas général / Demande hors périmètre Connecteo
  return {
    text: `J'ai bien noté votre recherche : « ${query} ».\n\nCette demande semble dépasser les données locales de l'application Connecteo. Pour que vous ne restiez pas bloqué, voici des raccourcis directs pour continuer vos recherches :`,
    places: [
      {
        name: `Recherche de lieu : ${query}`,
        description: "Explorer cette zone sur la carte Connecteo.",
        latitude: -18.91,
        longitude: 47.525,
        address: "Centre Antananarivo",
      },
    ],
    externalLinks: [
      {
        title: `Recherche Google pour : "${query}"`,
        url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
        description: "Résultats complets du web",
      },
      {
        title: `Voir sur Google Maps externe`,
        url: `https://www.google.com/maps/search/${encodeURIComponent(query)}`,
        description: "Recherche géographique mondiale",
      },
    ],
    provider: "local",
  };
}

/**
 * Point d'entrée principal avec bascule automatique :
 * 1. Google Gemini (Priorité 1)
 * 2. OpenAI (Secours si Gemini est épuisé ou manque de token)
 * 3. xAI Grok (secours si Gemini et OpenAI échouent)
 * 4. Fallback local intelligent (garantit que l'application ne plante jamais)
 */
export async function sendAIMessage(query: string, history: AIMessage[] = []): Promise<AIResponse> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      text: "Bonjour ! Comment puis-je vous aider aujourd'hui ? Vous pouvez rechercher un lieu, un service ou une question.",
      places: [],
      externalLinks: [],
      provider: "local",
    };
  }

  // 1. Essai Google Gemini
  if (GEMINI_API_KEY) {
    try {
      console.log("[AI] Requête envoyée à Google Gemini...");
      return await callGemini(trimmed, history);
    } catch (err: any) {
      console.warn("[AI] Bascule Gemini -> Erreur ou épuisement de token:", err?.message || err);
    }
  }

  // 2. Essai OpenAI
  if (OPENAI_API_KEY) {
    try {
      console.log("[AI] Requête envoyée à OpenAI (gpt-4o-mini)...");
      return await callOpenAI(trimmed, history);
    } catch (err: any) {
      if (err?.message?.includes("insufficient_quota") || err?.message?.includes("credit_balance_exhausted")) {
        console.warn("[AI] OpenAI: Solde épuisé (0 crédit restant sur platform.openai.com). Bascule vers le mode local.");
      } else {
        console.warn("[AI] Bascule OpenAI -> Erreur ou épuisement de token:", err?.message || err);
      }
    }
  }

  // 3. Essai xAI Grok avant le moteur local
  if (GROK_API_KEY) {
    try {
      console.log("[AI] Requête envoyée à xAI Grok (grok-3-mini)...");
      return await callGrok(trimmed, history);
    } catch (err: any) {
      console.warn("[AI] Bascule Grok -> Erreur ou épuisement de token:", err?.message || err);
    }
  }

  // 4. Fallback local intelligent garanti
  console.log("[AI] Utilisation du mode assistant local / de secours.");
  return localSmartFallback(trimmed);
}
