import { sleep } from "../utils/sleep";

/**
 * Base URL for the Mock API. Falls back to the public mock server if no
 * environment variable is set, but you should configure VITE_MOCK_API_BASE_URL
 * in a .env file for local development (see README).
 */
const BASE_URL = import.meta.env.VITE_MOCK_API_BASE_URL || "https://sg-mock-api.lalamove.com";

/** Maximum number of times we will poll GET /route/:token before giving up. */
const MAX_POLL_ATTEMPTS = 20;

/** Delay between polling attempts, in milliseconds. */
const POLL_INTERVAL_MS = 1500;

/**
 * Custom error type so the UI layer can distinguish between:
 * - a routing failure reported by the backend (e.g. "Location not accessible by car")
 * - a hard/network error (e.g. HTTP 500, polling timeout)
 */
export class RouteApiError extends Error {
  /**
   * @param {string} message - human readable error message
   * @param {"backend-failure"|"network-error"|"timeout"} type - category of error
   */
  constructor(message, type = "network-error") {
    super(message);
    this.name = "RouteApiError";
    this.type = type;
  }
}

/**
 * Submits a routing request to the Mock API.
 *
 * @param {string} origin - address of the pickup point
 * @param {string} destination - address of the drop-off point
 * @returns {Promise<string>} the processing token
 * @throws {RouteApiError} if the request fails
 */
export async function submitRoute(origin, destination) {
  let response;
  try {
    response = await fetch(`${BASE_URL}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin, destination }),
    });
  } catch (err) {
    // Network-level failure (e.g. offline, CORS, DNS) - fetch throws, doesn't resolve.
    console.error("[routeApi] Network error while submitting route", { origin, destination, err });
    throw new RouteApiError(
      "Could not reach the routing service. Check your connection and try again.",
      "network-error"
    );
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => "<unreadable body>");
    console.error("[routeApi] Submit request failed", { status: response.status, body: rawBody });
    throw new RouteApiError(
      `Routing service returned an error (HTTP ${response.status}). Please try again.`,
      "network-error"
    );
  }

  let data;
  try {
    data = await response.json();
  } catch (err) {
    console.error("[routeApi] Could not parse submit response as JSON", { err });
    throw new RouteApiError("Routing service returned an invalid response.", "network-error");
  }

  if (!data || typeof data.token !== "string") {
    console.error("[routeApi] Submit response missing token", { data });
    throw new RouteApiError("Routing service did not return a valid token.", "network-error");
  }

  console.info("[routeApi] Submitted route, got token:", data.token);
  return data.token;
}

/**
 * Performs a single poll of GET /route/:token.
 *
 * @param {string} token
 * @returns {Promise<object>} parsed JSON body
 * @throws {RouteApiError} on network/HTTP failure
 */
async function pollOnce(token) {
  const url = `${BASE_URL}/route/${token}`;
  let response;
  try {
    response = await fetch(url);
  } catch (err) {
    console.error("[routeApi] Network error while polling", { url, err });
    throw new RouteApiError(
      "Could not reach the routing service while checking status.",
      "network-error"
    );
  }

  if (!response.ok) {
    // Log the raw body so we can see *why* the backend 500'd, since the
    // Mock API sometimes returns a plain-text error message rather than JSON.
    const rawBody = await response.text().catch(() => "<unreadable body>");
    console.error("[routeApi] Poll request failed", {
      url,
      status: response.status,
      body: rawBody,
    });
    throw new RouteApiError(
      `Routing service returned an error (HTTP ${response.status}) while checking status.`,
      "network-error"
    );
  }

  try {
    return await response.json();
  } catch (err) {
    console.error("[routeApi] Could not parse poll response as JSON", { url, err });
    throw new RouteApiError("Routing service returned an invalid status response.", "network-error");
  }
}

/**
 * Polls GET /route/:token until the backend reports "success" or "failure",
 * retrying automatically while status is "in progress". Stops immediately
 * on any error response, and stops after MAX_POLL_ATTEMPTS with a timeout error.
 *
 * @param {string} token - processing token returned from submitRoute
 * @param {object} [options]
 * @param {(attempt: number) => void} [options.onRetry] - called before each retry, 1-indexed
 * @returns {Promise<{path: [string, string][], total_distance: number, total_time: number}>}
 * @throws {RouteApiError}
 */
export async function pollRoute(token, { onRetry } = {}) {
  for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt += 1) {
    const data = await pollOnce(token);

    if (data.status === "success") {
      if (!Array.isArray(data.path)) {
        throw new RouteApiError("Routing service returned a malformed route.", "network-error");
      }
      return {
        path: data.path,
        total_distance: data.total_distance,
        total_time: data.total_time,
      };
    }

    if (data.status === "failure") {
      // Backend explicitly reported it cannot compute this route - stop, don't retry.
      throw new RouteApiError(data.error || "The route could not be calculated.", "backend-failure");
    }

    if (data.status === "in progress") {
      if (attempt === MAX_POLL_ATTEMPTS) {
        break;
      }
      if (onRetry) onRetry(attempt);
      await sleep(POLL_INTERVAL_MS);
      continue;
    }

    // Unrecognized status - treat as a hard error rather than looping forever.
    throw new RouteApiError(`Routing service returned an unknown status: "${data.status}".`, "network-error");
  }

  throw new RouteApiError(
    "The routing service is taking too long to respond. Please try again later.",
    "timeout"
  );
}

/**
 * Convenience helper that submits a route request and polls until completion.
 *
 * @param {string} origin
 * @param {string} destination
 * @param {object} [options]
 * @param {(attempt: number) => void} [options.onRetry]
 * @returns {Promise<{path: [string, string][], total_distance: number, total_time: number}>}
 */
export async function requestRoute(origin, destination, options) {
  const token = await submitRoute(origin, destination);
  return pollRoute(token, options);
}
