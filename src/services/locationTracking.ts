import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { setDataAccessToken, supabase, supabaseAuth } from "@/lib/supabase";

export const LOCATION_TASK_NAME = "connecteo-position-tracking";

type LocationTaskData = {
  locations?: Location.LocationObject[];
};

async function savePosition(location: Location.LocationObject) {
  const { data, error: sessionError } = await supabaseAuth.auth.getSession();

  if (sessionError) {
    console.error("[Location] Session Cloud invalide :", sessionError.message);
    throw sessionError;
  }

  const session = data.session;
  if (!session) {
    throw new Error("Aucun utilisateur Cloud connecté");
  }

  setDataAccessToken(session.access_token);

  const payload = {
    id: session.user.id,
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    created_at: new Date().toISOString(),
  };

  const { data: saved, error: databaseError } = await supabase
    .from("positions")
    .upsert(payload, { onConflict: "id" })
    .select("id, latitude, longitude, created_at");

  if (databaseError) {
    console.error("[Location] Échec écriture positions :", {
      code: databaseError.code,
      message: databaseError.message,
      details: databaseError.details,
      hint: databaseError.hint,
    });
    throw databaseError;
  }

  if (!saved?.length) {
    throw new Error("La position n'a pas été renvoyée par la base (vérifier la table positions sur le serveur école).");
  }

  console.log("[Location] Position enregistrée :", saved[0]);
}

// Cette tâche doit être déclarée au niveau global pour fonctionner en arrière-plan.
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  console.log("[Location] Tâche exécutée");

  if (error) {
    console.error("[Location] Erreur du suivi :", error);
    return;
  }

  const locations = (data as LocationTaskData | undefined)?.locations;
  const location = locations?.[locations.length - 1];

  if (!location) {
    console.warn("[Location] Aucune position reçue");
    return;
  }

  console.log("[Location] Position reçue :", {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracy: location.coords.accuracy,
  });

  try {
    await savePosition(location);
  } catch (error) {
    console.error("[Location] Écriture impossible :", error);
  }
});

export type LocationPermissionNeed = "foreground" | "background";

/** Indique la permission manquante, sans rien demander et sans démarrer le suivi. */
export async function getLocationPermissionNeed(): Promise<LocationPermissionNeed | null> {
  if (Platform.OS === "web") return null;

  const foreground = await Location.getForegroundPermissionsAsync();
  if (foreground.status !== "granted") return "foreground";

  const background = await Location.getBackgroundPermissionsAsync();
  if (background.status !== "granted") return "background";

  return null;
}

/** Démarre le suivi si les permissions sont déjà accordées. Sinon indique laquelle manque, sans lever d'erreur. */
export async function ensureLocationTracking(): Promise<LocationPermissionNeed | null> {
  if (Platform.OS === "web") return null;

  const foreground = await Location.getForegroundPermissionsAsync();
  if (foreground.status !== "granted") return "foreground";

  const background = await Location.getBackgroundPermissionsAsync();
  if (background.status !== "granted") return "background";

  await beginLocationUpdates();
  return null;
}

/** Affiche la demande système, puis démarre le suivi. Retourne la permission encore manquante. */
export async function requestLocationAndStart(): Promise<LocationPermissionNeed | null> {
  if (Platform.OS === "web") return null;

  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== "granted") return "foreground";

  const background = await Location.requestBackgroundPermissionsAsync();
  if (background.status !== "granted") return "background";

  await beginLocationUpdates();
  return null;
}

async function beginLocationUpdates() {
  console.log("[Location] Démarrage du suivi");

  // Écrit immédiatement une première position, sans attendre le premier événement background.
  const currentLocation = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });
  await savePosition(currentLocation);

  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
  console.log("[Location] Tâche déjà démarrée :", started);
  if (started) return;

  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.High,
    timeInterval: 5_000,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: "Connecteo",
      notificationBody: "Votre position est en cours de partage",
      notificationColor: "#208AEF",
    },
    showsBackgroundLocationIndicator: true,
  });

  console.log("[Location] Suivi démarré avec un intervalle de 5 secondes");
}

export async function stopLocationTracking() {
  if (Platform.OS === "web") return;

  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
  if (started) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  }
}
