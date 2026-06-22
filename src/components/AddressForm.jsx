import { useState } from "react";
import AddressInput from "./AddressInput";

/**
 * Form for entering pickup (origin) and drop-off (destination) addresses,
 * with Submit / Reset actions. Mirrors the wireframe layout.
 *
 * @param {object} props
 * @param {(origin: string, destination: string) => void} props.onSubmit
 * @param {() => void} props.onReset
 * @param {boolean} props.isSubmitting
 * @param {boolean} props.placesLoaded
 */
export default function AddressForm({ onSubmit, onReset, isSubmitting, placesLoaded, hasSubmittedOnce }) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  const isValid = origin.trim().length > 0 && destination.trim().length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;
    onSubmit(origin.trim(), destination.trim());
  };

  const handleReset = () => {
    setOrigin("");
    setDestination("");
    onReset();
  };

  const submitLabel = isSubmitting ? "Submitting…" : hasSubmittedOnce ? "Re-Submit" : "Submit";

  return (
    <form className="address-form" onSubmit={handleSubmit}>
      <AddressInput
        id="origin"
        label="Starting location"
        value={origin}
        onChange={setOrigin}
        disabled={isSubmitting}
        placesLoaded={placesLoaded}
      />
      <AddressInput
        id="destination"
        label="Drop-off point"
        value={destination}
        onChange={setDestination}
        disabled={isSubmitting}
        placesLoaded={placesLoaded}
      />

      <div className="form-actions">
        <button type="submit" disabled={!isValid || isSubmitting}>
          {submitLabel}
        </button>
        <button type="button" onClick={handleReset} disabled={isSubmitting}>
          Reset
        </button>
      </div>
    </form>
  );
}
