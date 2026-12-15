import { describe, expect, it } from "vitest";
import {
  AppError,
  CLI_ERROR_CODES,
  CONVERSATION_ERROR_CODES,
  CSV_ERROR_CODES,
  CUSTOM_TOOL_ERROR_CODES,
  ENVIRONMENT_ERROR_CODES,
  FILE_ERROR_CODES,
  getSafeErrorSummary,
  GUARDRAIL_ERROR_CODES,
  LLM_ERROR_CODES,
  SQLITE_ERROR_CODES,
} from "../../../src/shared/index.js";

describe("getSafeErrorSummary", () => {
  it("maps known application error codes to reusable safe messages", () => {
    const error = new AppError(
      "Internal source path must not be shown.",
      "SOURCE_FILE_UNAVAILABLE",
      { cause: new Error("C:\\private\\workspace\\secret.cs") },
    );

    expect(getSafeErrorSummary(error)).toEqual({
      message: "Causa: no se pudo leer el archivo de ejemplo.",
      code: "SOURCE_FILE_UNAVAILABLE",
    });
  });

  it("does not expose unknown error details", () => {
    const summary = getSafeErrorSummary(
      new Error("Bearer secret-token must not be shown."),
    );

    expect(summary).toEqual({
      message: "Causa: ocurrió un error inesperado.",
    });
    expect(summary.message).not.toContain("secret-token");
  });

  it("uses a centralized fallback code when the caller identifies the operation", () => {
    const summary = getSafeErrorSummary(
      new Error("Internal stream detail."),
      LLM_ERROR_CODES.streamProviderError,
    );

    expect(summary).toEqual({
      message: "Causa: el proveedor no pudo iniciar o completar la respuesta.",
      code: LLM_ERROR_CODES.streamProviderError,
    });
    expect(summary.message).not.toContain("Internal stream detail.");
  });

  it("provides a safe summary for every registered error code", () => {
    const codes = [
      ...Object.values(CLI_ERROR_CODES),
      ...Object.values(CONVERSATION_ERROR_CODES),
      ...Object.values(CSV_ERROR_CODES),
      ...Object.values(CUSTOM_TOOL_ERROR_CODES),
      ...Object.values(ENVIRONMENT_ERROR_CODES),
      ...Object.values(FILE_ERROR_CODES),
      ...Object.values(GUARDRAIL_ERROR_CODES),
      ...Object.values(LLM_ERROR_CODES),
      ...Object.values(SQLITE_ERROR_CODES),
    ];

    for (const code of codes) {
      const summary = getSafeErrorSummary(
        new AppError("Bearer secret-token must not be shown.", code),
      );

      expect(summary.code).toBe(code);
      expect(summary.message).not.toContain("secret-token");
      expect(summary.message).not.toBe(
        "Causa: la operación no pudo completarse.",
      );
    }
  });

  it("uses a generic message for unknown AppError codes without exposing its message", () => {
    const summary = getSafeErrorSummary(
      new AppError("private provider payload", "UNREGISTERED_CODE"),
    );

    expect(summary).toEqual({
      message: "Causa: la operación no pudo completarse.",
      code: "UNREGISTERED_CODE",
    });
  });
});
