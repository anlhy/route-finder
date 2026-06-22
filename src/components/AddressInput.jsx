import { useRef } from "react";
import { Autocomplete } from "@react-google-maps/api";

/**
 * A labeled text input with Google Places Autocomplete attached, plus a
 * clear ("x") button, matching the wireframe's input + clear-icon pattern.
 *
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {boolean} props.disabled
 * @param {boolean} props.placesLoaded - whether the Places library has loaded
 */
export default function AddressInput({ id, label, value, onChange, disabled, placesLoaded }) {
  const autocompleteRef = useRef(null);

  const handlePlaceChanged = () => {
    const place = autocompleteRef.current?.getPlace();
    if (place?.formatted_address) {
      onChange(place.formatted_address);
    } else if (place?.name) {
      onChange(place.name);
    }
  };

  const inputElement = (
    <input
      id={id}
      type="text"
      className="address-input"
      value={value}
      placeholder="Enter an address"
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      autoComplete="off"
    />
  );

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className="input-with-clear">
        {placesLoaded ? (
          <Autocomplete
            onLoad={(autocomplete) => {
              autocompleteRef.current = autocomplete;
            }}
            onPlaceChanged={handlePlaceChanged}
          >
            {inputElement}
          </Autocomplete>
        ) : (
          inputElement
        )}
        {value && (
          <button
            type="button"
            className="clear-button"
            aria-label={`Clear ${label}`}
            onClick={() => onChange("")}
            disabled={disabled}
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
