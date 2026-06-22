import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { submitRoute, pollRoute, requestRoute, RouteApiError } from "../api/routeApi";

function jsonResponse(body, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

describe("submitRoute", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the token on a successful POST /route", async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ token: "abc-123" }));

    const token = await submitRoute("Innocentre, Hong Kong", "Hong Kong International Airport");

    expect(token).toBe("abc-123");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/route$/);
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      origin: "Innocentre, Hong Kong",
      destination: "Hong Kong International Airport",
    });
  });

  it("throws a RouteApiError on HTTP 500", async () => {
    fetch.mockResolvedValueOnce(jsonResponse("Internal Server Error", false, 500));

    await expect(submitRoute("A", "B")).rejects.toThrow(RouteApiError);
  });

  it("throws a RouteApiError when fetch rejects (network failure)", async () => {
    fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(submitRoute("A", "B")).rejects.toThrow(RouteApiError);
  });

  it("throws a RouteApiError if the response has no token", async () => {
    fetch.mockResolvedValueOnce(jsonResponse({}));

    await expect(submitRoute("A", "B")).rejects.toThrow(RouteApiError);
  });
});

describe("pollRoute", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("returns the route immediately on success", async () => {
    fetch.mockResolvedValueOnce(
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

    const promise = pollRoute("tok");
    const result = await promise;

    expect(result.path).toHaveLength(2);
    expect(result.total_distance).toBe(20000);
    expect(result.total_time).toBe(1800);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries while status is 'in progress', then resolves on success", async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse({ status: "in progress" }))
      .mockResolvedValueOnce(jsonResponse({ status: "in progress" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "success",
          path: [["22.0", "114.0"]],
          total_distance: 100,
          total_time: 10,
        })
      );

    const onRetry = vi.fn();
    const promise = pollRoute("tok", { onRetry });

    // Flush the two retry delays.
    await vi.advanceTimersByTimeAsync(1500);
    await vi.advanceTimersByTimeAsync(1500);

    const result = await promise;

    expect(result.total_distance).toBe(100);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenNthCalledWith(1, 1);
    expect(onRetry).toHaveBeenNthCalledWith(2, 2);
  });

  it("stops retrying and throws immediately on a 'failure' status", async () => {
    fetch.mockResolvedValueOnce(
      jsonResponse({ status: "failure", error: "Location not accessible by car" })
    );

    const promise = pollRoute("tok");

    await expect(promise).rejects.toMatchObject({
      name: "RouteApiError",
      type: "backend-failure",
      message: "Location not accessible by car",
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("stops immediately on an HTTP error and does not keep polling", async () => {
    fetch.mockResolvedValueOnce(jsonResponse("Internal Server Error", false, 500));

    await expect(pollRoute("tok")).rejects.toThrow(RouteApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives up with a timeout error after the max number of attempts", async () => {
    fetch.mockResolvedValue(jsonResponse({ status: "in progress" }));

    const promise = pollRoute("tok");
    const expectation = expect(promise).rejects.toMatchObject({ type: "timeout" });

    // Advance through all retry delays (20 attempts max).
    for (let i = 0; i < 20; i += 1) {
      await vi.advanceTimersByTimeAsync(1500);
    }

    await expectation;
  });
});

describe("requestRoute", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("submits then polls and returns the final route", async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse({ token: "tok-1" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "success",
          path: [["1", "2"]],
          total_distance: 5,
          total_time: 1,
        })
      );

    const result = await requestRoute("Origin", "Destination");

    expect(result.total_distance).toBe(5);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("propagates a submitRoute error without ever polling", async () => {
    fetch.mockResolvedValueOnce(jsonResponse("Internal Server Error", false, 500));

    await expect(requestRoute("A", "B")).rejects.toThrow(RouteApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
