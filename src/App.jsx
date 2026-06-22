import { useJsApiLoader } from "@react-google-maps/api";
import AddressForm from "./components/AddressForm";
import MapView from "./components/MapView";
import RouteInfo from "./components/RouteInfo";
import { useRoute } from "./hooks/useRoute";

// Google Maps libraries we need beyond the core map: "places" for
// Autocomplete (bonus requirement).
const GOOGLE_MAPS_LIBRARIES = ["places"];

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

export default function App() {
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const { status, path, totalDistance, totalTime, errorMessage, retryCount, submit, reset } = useRoute();

  const isSubmitting = status === "submitting" || status === "retrying";

  return (
    <div className="app">
      <header className="app__header">
        <span className="tag-dot" aria-hidden="true" />
        <h1>Route Finder</h1>
      </header>

      <div className="app__body">
        <aside className="app__sidebar">
          {!GOOGLE_MAPS_API_KEY && (
            <p className="route-info route-info--error">
              No Google Maps API key configured. See README for setup instructions.
            </p>
          )}
          {loadError && (
            <p className="route-info route-info--error">Failed to load Google Maps. Check your API key.</p>
          )}

          <AddressForm
            onSubmit={submit}
            onReset={reset}
            isSubmitting={isSubmitting}
            placesLoaded={isLoaded}
            hasSubmittedOnce={status !== "idle"}
          />

          <RouteInfo
            status={status}
            totalDistance={totalDistance}
            totalTime={totalTime}
            errorMessage={errorMessage}
            retryCount={retryCount}
          />
        </aside>

        <main className="app__map">
          <MapView isLoaded={isLoaded} path={path} />
        </main>
      </div>
    </div>
  );
}
