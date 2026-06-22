import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddressForm from "../components/AddressForm";

describe("AddressForm", () => {
  it("disables the Submit button until both fields have a value", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <AddressForm onSubmit={onSubmit} onReset={vi.fn()} isSubmitting={false} placesLoaded={false} />
    );

    const submitButton = screen.getByRole("button", { name: /submit/i });
    expect(submitButton).toBeDisabled();

    await user.type(screen.getByLabelText(/starting location/i), "Innocentre, Hong Kong");
    expect(submitButton).toBeDisabled();

    await user.type(
      screen.getByLabelText(/drop-off point/i),
      "Hong Kong International Airport"
    );
    expect(submitButton).toBeEnabled();
  });

  it("calls onSubmit with trimmed origin and destination", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <AddressForm onSubmit={onSubmit} onReset={vi.fn()} isSubmitting={false} placesLoaded={false} />
    );

    await user.type(screen.getByLabelText(/starting location/i), "  Innocentre  ");
    await user.type(screen.getByLabelText(/drop-off point/i), "  HKIA  ");
    await user.click(screen.getByRole("button", { name: /submit/i }));

    expect(onSubmit).toHaveBeenCalledWith("Innocentre", "HKIA");
  });

  it("calls onReset and clears inputs when Reset is clicked", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();

    render(
      <AddressForm onSubmit={vi.fn()} onReset={onReset} isSubmitting={false} placesLoaded={false} />
    );

    const originInput = screen.getByLabelText(/starting location/i);
    await user.type(originInput, "Innocentre");
    await user.click(screen.getByRole("button", { name: /reset/i }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(originInput).toHaveValue("");
  });

  it("disables inputs and buttons while isSubmitting is true", () => {
    render(
      <AddressForm onSubmit={vi.fn()} onReset={vi.fn()} isSubmitting={true} placesLoaded={false} />
    );

    expect(screen.getByLabelText(/starting location/i)).toBeDisabled();
    expect(screen.getByLabelText(/drop-off point/i)).toBeDisabled();
    expect(screen.getByRole("button", { name: /submitting/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /reset/i })).toBeDisabled();
  });

  it('shows "Submit" before any request, and "Re-Submit" after one has happened', () => {
    const { rerender } = render(
      <AddressForm
        onSubmit={vi.fn()}
        onReset={vi.fn()}
        isSubmitting={false}
        placesLoaded={false}
        hasSubmittedOnce={false}
      />
    );

    expect(screen.getByRole("button", { name: "Submit" })).toBeInTheDocument();

    rerender(
      <AddressForm
        onSubmit={vi.fn()}
        onReset={vi.fn()}
        isSubmitting={false}
        placesLoaded={false}
        hasSubmittedOnce={true}
      />
    );

    expect(screen.getByRole("button", { name: "Re-Submit" })).toBeInTheDocument();
  });
});
