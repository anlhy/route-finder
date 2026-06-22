/**
 * Displays the current request status: loading/retry feedback, success
 * stats (distance/time), or an error message - matching the wireframe's
 * "total distance / total time" and "Location not accessible by car" states.
 *
 * @param {object} props
 * @param {import("../hooks/useRoute").RouteStatus} props.status
 * @param {number|null} props.totalDistance
 * @param {number|null} props.totalTime
 * @param {string|null} props.errorMessage
 * @param {number} props.retryCount
 */
export default function RouteInfo({ status, totalDistance, totalTime, errorMessage, retryCount }) {
  if (status === "submitting") {
    return (
      <p className="route-info route-info--pending" role="status">
        Submitting request…
      </p>
    );
  }

  if (status === "retrying") {
    return (
      <p className="route-info route-info--pending" role="status">
        Backend is busy, retrying… (attempt {retryCount})
      </p>
    );
  }

  if (status === "error") {
    return (
      <p className="route-info route-info--error" role="alert">
        {errorMessage}
      </p>
    );
  }

  if (status === "success") {
    return (
      <div className="route-info route-info--success">
        <div className="route-stat">
          <span className="route-stat__label">Total distance</span>
          <strong className="route-stat__value">{totalDistance}</strong>
        </div>
        <div className="route-stat">
          <span className="route-stat__label">Total time</span>
          <strong className="route-stat__value">{totalTime}</strong>
        </div>
      </div>
    );
  }

  return null;
}
