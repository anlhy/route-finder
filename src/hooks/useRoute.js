import { useCallback, useRef, useState } from "react";
import { requestRoute, RouteApiError } from "../api/routeApi";

/**
 * @typedef {"idle"|"submitting"|"retrying"|"success"|"error"} RouteStatus
 */

/**
 * Encapsulates the lifecycle of a route request: submitting, polling/retrying,
 * and surfacing the final success or error state to the UI.
 *
 * @returns {{
 *   status: RouteStatus,
 *   path: [string, string][] | null,
 *   totalDistance: number | null,
 *   totalTime: number | null,
 *   errorMessage: string | null,
 *   retryCount: number,
 *   submit: (origin: string, destination: string) => Promise<void>,
 *   reset: () => void,
 * }}
 */
export function useRoute() {
  const [status, setStatus] = useState("idle");
  const [path, setPath] = useState(null);
  const [totalDistance, setTotalDistance] = useState(null);
  const [totalTime, setTotalTime] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  // Guards against setting state from a stale request if the user resets
  // or re-submits while a previous request is still in flight.
  const requestIdRef = useRef(0);

  const reset = useCallback(() => {
    requestIdRef.current += 1; // invalidate any in-flight request
    setStatus("idle");
    setPath(null);
    setTotalDistance(null);
    setTotalTime(null);
    setErrorMessage(null);
    setRetryCount(0);
  }, []);

  const submit = useCallback(async (origin, destination) => {
    requestIdRef.current += 1;
    const thisRequestId = requestIdRef.current;

    setStatus("submitting");
    setErrorMessage(null);
    setRetryCount(0);

    try {
      const result = await requestRoute(origin, destination, {
        onRetry: (attempt) => {
          if (requestIdRef.current !== thisRequestId) return;
          setStatus("retrying");
          setRetryCount(attempt);
        },
      });

      if (requestIdRef.current !== thisRequestId) return; // stale, ignore

      setPath(result.path);
      setTotalDistance(result.total_distance);
      setTotalTime(result.total_time);
      setStatus("success");
    } catch (err) {
      if (requestIdRef.current !== thisRequestId) return; // stale, ignore

      const message =
        err instanceof RouteApiError ? err.message : "Something went wrong. Please try again.";
      setErrorMessage(message);
      setStatus("error");
    }
  }, []);

  return { status, path, totalDistance, totalTime, errorMessage, retryCount, submit, reset };
}
