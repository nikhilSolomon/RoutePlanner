// Loads the Google Maps JavaScript API once, with a key the user supplies.
// The key comes from .env.local (VITE_GOOGLE_MAPS_API_KEY) or, failing that,
// from this browser's localStorage, where the setup screen saves it.

const STORAGE_KEY = "routePlanner.googleMapsKey";

export const MAP_ID: string =
  import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID";

/**
 * The address to restrict a key to so it works for this copy of the app only:
 * the folder the app is served from, which on a shared host (GitHub Pages) is
 * narrower than the whole site.
 */
export function siteAddress(): string {
  return `${new URL("./", window.location.href).href}*`;
}

export function envKey(): string {
  return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "").trim();
}

export function getApiKey(): string {
  const fromEnv = envKey();
  if (fromEnv) return fromEnv;
  try {
    return (localStorage.getItem(STORAGE_KEY) ?? "").trim();
  } catch {
    return "";
  }
}

export function saveApiKey(key: string): void {
  localStorage.setItem(STORAGE_KEY, key.trim());
}

export function clearApiKey(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

let loading: Promise<void> | null = null;
const authFailureListeners = new Set<() => void>();

/** Google calls window.gm_authFailure when the key is rejected. */
export function onAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  return () => authFailureListeners.delete(listener);
}

export function loadGoogleMaps(key: string): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    // After the bootstrap loads, pull in every library the app reads from
    // the google.maps namespace, so components can use them synchronously.
    w.__routePlannerMapsReady = () => {
      Promise.all(
        ["core", "maps", "marker", "places", "streetView"].map((name) =>
          google.maps.importLibrary(name),
        ),
      ).then(() => resolve(), reject);
    };
    w.gm_authFailure = () => authFailureListeners.forEach((fn) => fn());

    const params = new URLSearchParams({
      key,
      v: "weekly",
      loading: "async",
      callback: "__routePlannerMapsReady",
      libraries: "maps,marker,places,streetView",
    });
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(
        new Error(
          "Could not reach Google Maps. Check your internet connection and try again.",
        ),
      );
    };
    document.head.appendChild(script);
  });
  return loading;
}
