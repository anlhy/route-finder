import { useEffect, useMemo, useState } from "react";
import { GoogleMap, Marker, Polyline, DirectionsRenderer } from "@react-google-maps/api";

const MAP_CONTAINER_STYLE = { width: "100%", height: "100%" };

const DEFAULT_CENTER = { lat: 22.3193, lng: 114.1694 }; // Hong Kong, used before any route exists

// A warm, desaturated map theme that sits naturally on the app's paper/cream
// palette instead of the default saturated Google Maps colors.
const MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#f3efe7" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#5b6760" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#fbf9f6" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
  { featureType: "road.arterial", elementType: "geometry", stylers: [{ color: "#fdfbf7" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#ead9c4" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#e3e8e2" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#f3efe7" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#ece6d8" }] },
  { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#d8d2c4" }] },
];

const MAP_OPTIONS = {
  styles: MAP_STYLES,
  disableDefaultUI: true,
  zoomControl: true,
  fullscreenControl: true,
};

/**
 * Converts the Mock API's [lat, lng] string-pair path into Google Maps
 * LatLngLiteral objects, in original (ascending) order.
 *
 * @param {[string, string][]} path
 * @returns {google.maps.LatLngLiteral[]}
 */
function toLatLngLiterals(path) {
  return path.map(([lat, lng]) => ({ lat: parseFloat(lat), lng: parseFloat(lng) }));
}

/**
 * Builds a numbered marker icon (1, 2, 3, ...) as a data-URI SVG "parcel tag" -
 * a small shipping-tag shape with a punched hole, in the app's accent color -
 * so each waypoint visibly shows its sequence and order per the requirements.
 *
 * @param {number} index - 1-based sequence number
 * @param {boolean} isLoaded - whether the Google Maps script has loaded
 * @returns {google.maps.Icon|undefined}
 */
function buildNumberedIcon(index, isLoaded) {
  if (!isLoaded || typeof window === "undefined" || !window.google) return undefined;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="50" viewBox="0 0 40 50">
      <path
        d="M20 1.5l16 9.5v15c0 11-7.5 18.5-16 22.5C11.5 44.5 4 37 4 26V11l16-9.5z"
        fill="#a47551"
        stroke="#fdf8f3"
        stroke-width="2"
      />
      <circle cx="20" cy="16" r="2.6" fill="#fdf8f3" />
      <circle cx="20" cy="29" r="11" fill="#fdf8f3" />
      <text
        x="20"
        y="34"
        font-size="14"
        font-family="Georgia, 'Times New Roman', serif"
        font-weight="600"
        text-anchor="middle"
        fill="#8b5e3c"
      >${index}</text>
    </svg>
  `.trim();

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new window.google.maps.Size(40, 50),
    anchor: new window.google.maps.Point(20, 50),
  };
}

/**
 * Renders the Google Map with numbered waypoint markers in sequence order.
 * If a driving route between the first and last waypoint can be computed
 * (bonus requirement), it is drawn using DirectionsRenderer; otherwise a
 * straight-line Polyline through the raw waypoints is drawn as a fallback.
 *
 * @param {object} props
 * @param {boolean} props.isLoaded - whether the Google Maps JS API has loaded
 * @param {[string, string][] | null} props.path - ordered [lat, lng] pairs from the API
 */
export default function MapView({ isLoaded, path }) {
  const [directionsState, setDirectionsState] = useState({ points: null, directions: null, failed: false });

  const points = useMemo(() => (path ? toLatLngLiterals(path) : []), [path]);

  // Bonus requirement: request an actual driving route (not just straight
  // lines) from Google's Directions Service, using intermediate waypoints
  // as route hints. Keyed by `points` so a new path always supersedes any
  // previous (possibly still in-flight) directions request.
  useEffect(() => {
    if (!isLoaded || points.length < 2 || !window.google) return;

    const directionsService = new window.google.maps.DirectionsService();
    const origin = points[0];
    const destination = points[points.length - 1];
    const waypoints = points.slice(1, -1).map((location) => ({ location, stopover: false }));

    let cancelled = false;

    directionsService.route(
      {
        origin,
        destination,
        waypoints,
        travelMode: window.google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (cancelled) return;
        if (status === "OK" && result) {
          setDirectionsState({ points, directions: result, failed: false });
        } else {
          // Fall back to drawing the raw waypoint polyline below.
          setDirectionsState({ points, directions: null, failed: true });
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [isLoaded, points]);

  const center = points[0] || DEFAULT_CENTER;

  if (!isLoaded) {
    return (
      <div className="map-placeholder">
        <p>Loading map…</p>
      </div>
    );
  }

  const isCurrent = directionsState.points === points;
  const directions = isCurrent ? directionsState.directions : null;
  const directionsFailed = isCurrent ? directionsState.failed : false;

  return (
    <GoogleMap
      mapContainerStyle={MAP_CONTAINER_STYLE}
      center={center}
      zoom={points.length ? 13 : 11}
      options={MAP_OPTIONS}
    >
      {/* Driving route (bonus): real roads, drawn whenever available */}
      {directions && (
        <DirectionsRenderer
          directions={directions}
          options={{ suppressMarkers: true, polylineOptions: { strokeColor: "#a47551", strokeWeight: 4 } }}
        />
      )}

      {/* Fallback straight-line route if Directions API couldn't compute one */}
      {!directions && directionsFailed && points.length > 1 && (
        <Polyline path={points} options={{ strokeColor: "#a47551", strokeWeight: 4 }} />
      )}

      {/* Numbered markers for every waypoint, in correct sequence order */}
      {points.map((point, index) => (
        <Marker
          key={`${point.lat}-${point.lng}-${index}`}
          position={point}
          icon={buildNumberedIcon(index + 1, isLoaded)}
          label={undefined}
          title={`Waypoint ${index + 1}`}
          zIndex={1000 - index}
        />
      ))}
    </GoogleMap>
  );
}
