import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRoute } from "../hooks/useRoute";

function jsonResponse(body, ok = true, status = 200) {
  return { ok, status, json: async () => body, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) };
}

describe("useRoute", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts in the idle state", () => {
    const { result } = renderHook(() => useRoute());

    expect(result.current.status).toBe("idle");
    expect(result.current.path).toBeNull();
    expect(result.current.errorMessage).toBeNull();
  });

  it("transitions to success and stores the path/distance/time", async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse({ token: "tok" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "success",
          path: [
            ["22.372081", "114.107877"],
            ["22.284419", "114.159510"],
          ],
          total_distance: 20000,
          total_time: 1800,
        })
      );

    const { result } = renderHook(() => useRoute());

    await act(async () => {
      await result.current.submit("Innocentre", "HKIA");
    });

    expect(result.current.status).toBe("success");
    expect(result.current.path).toHaveLength(2);
    expect(result.current.totalDistance).toBe(20000);
    expect(result.current.totalTime).toBe(1800);
  });

  it("transitions to error state with the backend failure message", async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse({ token: "tok" }))
      .mockResolvedValueOnce(
        jsonResponse({ status: "failure", error: "Location not accessible by car" })
      );

    const { result } = renderHook(() => useRoute());

    await act(async () => {
      await result.current.submit("A", "B");
    });

    expect(result.current.status).toBe("error");
    expect(result.current.errorMessage).toBe("Location not accessible by car");
    expect(result.current.path).toBeNull();
  });

  it("transitions to error state on a network/HTTP failure", async () => {
    fetch.mockResolvedValueOnce(jsonResponse("Internal Server Error", false, 500));

    const { result } = renderHook(() => useRoute());

    await act(async () => {
      await result.current.submit("A", "B");
    });

    expect(result.current.status).toBe("error");
    expect(result.current.errorMessage).toMatch(/error/i);
  });

  it("reset() clears state back to idle", async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse({ token: "tok" }))
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", path: [["1", "2"]], total_distance: 5, total_time: 1 })
      );

    const { result } = renderHook(() => useRoute());

    await act(async () => {
      await result.current.submit("A", "B");
    });
    expect(result.current.status).toBe("success");

    act(() => {
      result.current.reset();
    });

    expect(result.current.status).toBe("idle");
    expect(result.current.path).toBeNull();
    expect(result.current.errorMessage).toBeNull();
  });
});
