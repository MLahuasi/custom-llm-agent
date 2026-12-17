import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AppError, envs, loadEnvironment } from "../../../src/shared/index.js";

const originalValues = new Map<string, string | undefined>();

/**
 * Sets an environment value while retaining its previous state for cleanup.
 *
 * @param name Variable name to set.
 * @param value Value assigned to the variable.
 */
function setEnvironmentVariable(name: string, value: string): void {
  if (!originalValues.has(name)) {
    originalValues.set(name, process.env[name]);
  }
  process.env[name] = value;
}

afterEach(() => {
  for (const [name, value] of originalValues) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
  originalValues.clear();
});

describe("centralized environment configuration", () => {
  it("preserves process values when loading the environment file repeatedly", () => {
    const directory = mkdtempSync(join(tmpdir(), "custom-llm-agent-"));
    const environmentFile = join(directory, ".env.test");
    const existingVariable = "TEST_ENVIRONMENT_PRECEDENCE";
    const fileVariable = "TEST_ENVIRONMENT_FILE_VALUE";
    setEnvironmentVariable(existingVariable, "process-value");
    originalValues.set(fileVariable, process.env[fileVariable]);
    writeFileSync(
      environmentFile,
      `${existingVariable}=file-value\n${fileVariable}=loaded-value\n`,
    );

    try {
      loadEnvironment(environmentFile);
      loadEnvironment(environmentFile);

      expect(process.env[existingVariable]).toBe("process-value");
      expect(process.env[fileVariable]).toBe("loaded-value");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("returns defaults for absent numeric settings and undefined optional strings", () => {
    expect(envs.providers.openai.apiKey).toBeUndefined();
    expect(envs.llm.execution.maxIterations).toBe(8);
    expect(envs.llm.usage.maxRequests).toBe(20);
    expect(envs.guardrails.maxInputLength).toBe(8_000);
    expect(envs.rag.topK).toBe(5);
  });

  it("preserves Number-compatible numeric formats", () => {
    setEnvironmentVariable("LLM_MAX_ITERATIONS", "1e3");
    setEnvironmentVariable("LLM_MAX_TOOL_CALLS", "1.0");

    expect(envs.llm.execution.maxIterations).toBe(1_000);
    expect(envs.llm.execution.maxToolCalls).toBe(1);
  });

  it.each([
    ["LLM_MAX_ITERATIONS", "0", "LLM_INVALID_LIMIT"],
    ["GUARDRAIL_MAX_REQUESTS", "-1", "GUARDRAIL_INVALID_CONFIGURATION"],
    ["RAG_TOP_K", "1.5", "RAG_INVALID_CONFIGURATION"],
  ])("rejects invalid %s without exposing its value", (name, value, code) => {
    setEnvironmentVariable(name, value);

    let thrown: unknown;
    try {
      if (name === "LLM_MAX_ITERATIONS") {
        void envs.llm.execution.maxIterations;
      } else if (name === "GUARDRAIL_MAX_REQUESTS") {
        void envs.guardrails.maxRequests;
      } else {
        void envs.rag.topK;
      }
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(AppError);
    expect(thrown).toMatchObject({ code });
    expect(String(thrown)).not.toContain(value);
  });
});
