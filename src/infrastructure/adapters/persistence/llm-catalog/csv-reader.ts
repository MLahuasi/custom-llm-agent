import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import {
  AppError,
  SUPPORTED_LLM_PROVIDERS,
} from "../../../../shared/index.js";

/** Column names required by the versioned LLM catalog CSV. */
export const LLM_CATALOG_CSV_HEADERS = [
  "provider",
  "model",
  "type",
  "input_price_per_million",
  "output_price_per_million",
  "tool_calling",
] as const;

/** A validated row from the LLM catalog CSV. */
export interface LlmCatalogCsvRow {
  provider: string;
  model: string;
  type: "chat" | "embedding";
  inputPricePerMillion: number | null;
  outputPricePerMillion: number | null;
  toolCalling: boolean;
}

type RawCsvRecord = string[];

/** Reads and validates an LLM catalog CSV file from disk.
 *
 * @param filePath Path to the CSV file.
 * @returns Validated catalog rows.
 */
export async function readLlmCatalogCsv(
  filePath: string,
): Promise<LlmCatalogCsvRow[]> {
  // Read the source as UTF-8 and keep filesystem failures separate from CSV failures.
  let content: string;
  try {
    content = await readFile(filePath, "utf8");
  } catch (error) {
    throw new AppError(
      "The LLM catalog CSV could not be read.",
      "LLM_CATALOG_CSV_READ_FAILED",
      { cause: error, context: { filePath } },
    );
  }

  return parseLlmCatalogCsv(content);
}

/** Parses and validates an LLM catalog CSV string.
 *
 * @param content CSV content to parse.
 * @returns Validated catalog rows.
 */
export function parseLlmCatalogCsv(content: string): LlmCatalogCsvRow[] {
  let records: RawCsvRecord[];

  // Let csv-parse handle quoted fields, BOMs, whitespace, and empty lines.
  try {
    records = parse(content, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: false,
    }) as RawCsvRecord[];
  } catch (error) {
    throw new AppError(
      "The LLM catalog CSV has invalid syntax.",
      "LLM_CATALOG_CSV_PARSE_FAILED",
      { cause: error },
    );
  }

  // Validate the header before interpreting any data rows.
  validateHeaders(records[0]);

  // Convert and validate every row so a malformed snapshot is rejected completely.
  const rows = records.slice(1).map((record, index) =>
    validateCatalogRow(record, index + 2),
  );

  // Reject repeated identities before any caller can plan a partial snapshot.
  const identities = new Set<string>();
  rows.forEach((row, index) => {
    const identity = `${row.provider}\u0000${row.model}\u0000${row.type}`;
    if (identities.has(identity)) {
      throw new AppError(
        "The LLM catalog CSV contains a duplicate model.",
        "LLM_CATALOG_CSV_DUPLICATE_MODEL",
        { context: { lineNumber: index + 2 } },
      );
    }

    identities.add(identity);
  });

  return rows;
}

/** Validates the exact CSV header required by the catalog contract.
 *
 * @param header Parsed header row.
 */
function validateHeaders(header: RawCsvRecord | undefined): void {
  if (
    !header ||
    header.length !== LLM_CATALOG_CSV_HEADERS.length ||
    header.some(
      (value, index) => value !== LLM_CATALOG_CSV_HEADERS[index],
    )
  ) {
    throw new AppError(
      "The LLM catalog CSV header is invalid.",
      "LLM_CATALOG_CSV_INVALID_HEADERS",
      { context: { expectedHeaders: [...LLM_CATALOG_CSV_HEADERS] } },
    );
  }
}

/** Validates and maps one raw CSV row.
 *
 * @param record Parsed row values.
 * @param lineNumber One-based source line number.
 * @returns A validated catalog row.
 */
function validateCatalogRow(
  record: RawCsvRecord,
  lineNumber: number,
): LlmCatalogCsvRow {
  if (record.length !== LLM_CATALOG_CSV_HEADERS.length) {
    throw invalidRowError(lineNumber, "column count");
  }

  const [provider, model, type, inputPrice, outputPrice, toolCalling] = record;

  if (!SUPPORTED_LLM_PROVIDERS.has(provider)) {
    throw invalidRowError(lineNumber, "provider");
  }

  if (!model) {
    throw invalidRowError(lineNumber, "model");
  }

  if (type !== "chat" && type !== "embedding") {
    throw invalidRowError(lineNumber, "type");
  }

  return {
    provider,
    model,
    type,
    inputPricePerMillion: parsePrice(inputPrice, lineNumber, "input"),
    outputPricePerMillion: parsePrice(outputPrice, lineNumber, "output"),
    toolCalling: parseToolCalling(toolCalling, lineNumber),
  };
}

/** Parses the explicit CSV capability flag.
 *
 * @param value Raw `yes` or `no` value.
 * @param lineNumber One-based source line number.
 * @returns Whether the model supports tool calling.
 */
function parseToolCalling(value: string, lineNumber: number): boolean {
  if (value === "yes") {
    return true;
  }
  if (value === "no") {
    return false;
  }
  throw invalidRowError(lineNumber, "tool calling");
}

/** Converts an optional decimal price while preserving missing values as null.
 *
 * @param value Raw CSV price.
 * @param lineNumber One-based source line number.
 * @param priceName Price column category.
 * @returns A non-negative decimal or null.
 */
function parsePrice(
  value: string,
  lineNumber: number,
  priceName: "input" | "output",
): number | null {
  if (!value) {
    return null;
  }

  if (!DECIMAL_PATTERN.test(value)) {
    throw invalidRowError(lineNumber, `${priceName} price`);
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw invalidRowError(lineNumber, `${priceName} price`);
  }

  return parsed;
}

/** Creates a safe validation error without including CSV content.
 *
 * @param lineNumber One-based source line number.
 * @param field Invalid field category.
 * @returns A catalog CSV validation error.
 */
function invalidRowError(lineNumber: number, field: string): AppError {
  return new AppError(
    "The LLM catalog CSV contains an invalid row.",
    "LLM_CATALOG_CSV_INVALID_ROW",
    { context: { lineNumber, field } },
  );
}

const DECIMAL_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
