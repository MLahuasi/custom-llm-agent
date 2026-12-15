import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError, handleError } from "../../../src/shared/index.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("handleError", () => {
  it("logs only normalized identifiers for an AppError", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const error = new AppError("secret prompt text", "CONFIGURATION_ERROR", {
      context: { variableName: "private value" },
    });

    expect(() => handleError(error)).not.toThrow();
    expect(consoleError).toHaveBeenCalledWith("Application error:", {
      name: "AppError",
      code: "CONFIGURATION_ERROR",
    });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "secret prompt text",
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      "private value",
    );
  });

  it("normalizes native errors and logs their original cause", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const originalError = new Error("Unexpected failure.");
    handleError(originalError);

    expect(consoleError).toHaveBeenCalledWith("Application error:", {
      name: "Error",
      code: "UNEXPECTED_ERROR",
      cause: originalError,
    });
  });

  it("logs unknown thrown values as their original cause", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const originalCause = { secret: "must not be logged" };
    expect(() => handleError(originalCause)).not.toThrow();
    expect(consoleError).toHaveBeenCalledWith("Application error:", {
      name: "UnknownError",
      code: "UNKNOWN_ERROR",
      cause: originalCause,
    });
    expect(consoleError.mock.calls[0]?.[1]).toHaveProperty(
      "cause",
      originalCause,
    );
  });

  it("does not propagate failures raised by the logger", () => {
    vi.spyOn(console, "error").mockImplementation(() => {
      throw new Error("logger failure");
    });

    expect(() => handleError(new Error("unexpected"))).not.toThrow();
  });
});
