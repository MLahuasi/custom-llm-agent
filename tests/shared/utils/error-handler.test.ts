import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError, handleError } from "../../../src/shared/index.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("handleError", () => {
  it("does not log an AppError outside the dev environment", () => {
    vi.stubEnv("APP_ENV", "production");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const error = new AppError("secret prompt text", "CONFIGURATION_ERROR", {
      context: { variableName: "private value" },
    });

    expect(() => handleError(error)).not.toThrow();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("logs native errors and their original cause in dev", () => {
    vi.stubEnv("APP_ENV", "dev");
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

  it("logs unknown thrown values as their original cause in dev", () => {
    vi.stubEnv("APP_ENV", "dev");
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

  it("does not log errors outside the exact dev environment", () => {
    vi.stubEnv("APP_ENV", "development");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const error = new Error("private provider details");

    handleError(error);

    expect(consoleError).not.toHaveBeenCalled();
  });

  it("prints an AppError cause in dev for operator diagnosis", () => {
    vi.stubEnv("APP_ENV", "dev");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const cause = new Error("Original provider failure");
    const error = new AppError("Safe message", "LLM_PROVIDER_ERROR", { cause });

    handleError(error);

    expect(consoleError).toHaveBeenCalledWith("Application error:", {
      name: "AppError",
      code: "LLM_PROVIDER_ERROR",
      cause,
    });
  });

  it("does not propagate failures raised by the logger", () => {
    vi.stubEnv("APP_ENV", "dev");
    vi.spyOn(console, "error").mockImplementation(() => {
      throw new Error("logger failure");
    });

    expect(() => handleError(new Error("unexpected"))).not.toThrow();
  });
});
