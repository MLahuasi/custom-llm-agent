import type {
  CustomTool,
  LlmToolDefinition,
  ToolAction,
} from "../../../../../application/index.js";
import { createToolBinding as bindTool } from "../../../../../application/index.js";
import { CUSTOM_TOOL_ERROR_CODES, isRecord } from "../../../../../shared/index.js";
import type {
  FindFileArguments,
  FindFileResult,
  ListFilesArguments,
  ListFilesResult,
  ReadFileArguments,
  ReadFileResult,
  SearchFileContentArguments,
  SearchFileContentResult,
} from "../../actions/filesystem/contracts.js";

/** Neutral definition for the visible-file listing tool. */
export const LIST_FILES_DEFINITION: LlmToolDefinition = Object.freeze({
  name: "list_files",
  description:
    "List visible files under the configured source root (src/). Paths are relative to that root; omit path to list its root.",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Optional directory path relative to the configured source root; do not prefix with src/." },
      extension: { type: "string", description: "Optional file extension." },
    },
    additionalProperties: false,
  },
});

/** Neutral definition for the exact-name file search tool. */
export const FIND_FILE_DEFINITION: LlmToolDefinition = Object.freeze({
  name: "find_file",
  description:
    "Find visible files by exact filename under the configured source root (src/). Paths are relative to that root.",
  inputSchema: {
    type: "object",
    properties: {
      file_name: { type: "string", description: "Exact filename to find." },
      path: { type: "string", description: "Optional directory path relative to the configured source root; do not prefix with src/." },
    },
    required: ["file_name"],
    additionalProperties: false,
  },
});

/** Neutral definition for reading one bounded file. */
export const READ_FILE_DEFINITION: LlmToolDefinition = Object.freeze({
  name: "read_file",
  description: "Read a visible UTF-8 file under the configured source root (src/). The file path is relative to that root; do not prefix with src/.",
  inputSchema: {
    type: "object",
    properties: {
      file_path: { type: "string", description: "File path relative to the configured source root; do not prefix with src/." },
    },
    required: ["file_path"],
    additionalProperties: false,
  },
});

/** Neutral definition for bounded content search. */
export const SEARCH_FILE_CONTENT_DEFINITION: LlmToolDefinition = Object.freeze({
  name: "search_file_content",
  description: "Search visible files under the configured source root (src/) and return bounded line context.",
  inputSchema: {
    type: "object",
    properties: {
      searchText: { type: "string", description: "Text to find." },
      path: {
        type: "string",
        description: "Optional file or directory path relative to the configured source root; do not prefix with src. Omit to search the source root.",
      },
    },
    required: ["searchText"],
    additionalProperties: false,
  },
});

/**
 * Composes the read_file tool with filesystem actions.
 *
 * @param actions Filesystem actions bounded by the composed project root.
 * @returns A neutral custom tool for reading files.
 */
export function createReadFileTool(
  action: ToolAction<ReadFileArguments, ReadFileResult>,
): CustomTool {
  return bindTool({
    definition: READ_FILE_DEFINITION,
    action,
    parse(value) {
      if (
        !isRecord(value) ||
        Object.keys(value).some((key) => key !== 'file_path')
      ) {
        return null;
      }
      const filePath = value.file_path;
      return typeof filePath === 'string' && filePath.trim().length > 0
        ? { filePath }
        : null;
    },
    serialize(result) {
      return JSON.stringify(result);
    },
    invalidArguments() {
      return JSON.stringify({
        success: false,
        operation: 'read_file',
        error: { code: CUSTOM_TOOL_ERROR_CODES.invalidArguments },
      });
    },
  });
}

/**
 * Composes the search_file_content tool with filesystem actions.
 *
 * @param actions Filesystem actions bounded by the composed project root.
 * @returns A neutral custom tool for searching file contents.
 */
export function createSearchFileContentTool(
  action: ToolAction<SearchFileContentArguments, SearchFileContentResult>,
): CustomTool {
  return bindTool({
    definition: SEARCH_FILE_CONTENT_DEFINITION,
    action,
    parse(value) {
      if (
        !isRecord(value) ||
        Object.keys(value).some((key) => !["searchText", "path"].includes(key))
      ) {
        return null;
      }
      const searchText = value.searchText;
      const path = value.path;
      if (
        typeof searchText !== "string" ||
        searchText.length === 0 ||
        (path !== undefined && typeof path !== "string")
      ) {
        return null;
      }
      return {
        searchText,
        ...(path === undefined ? {} : { path }),
      };
    },
    serialize(result) {
      return JSON.stringify(result);
    },
    invalidArguments() {
      return JSON.stringify({
        success: false,
        operation: "search_file_content",
        error: { code: CUSTOM_TOOL_ERROR_CODES.invalidArguments },
      });
    },
  });
}

/**
 * Composes the find_file tool with filesystem actions.
 *
 * @param actions Filesystem actions bounded by the composed project root.
 * @returns A neutral custom tool for finding files.
 */
export function createFindFileTool(
  action: ToolAction<FindFileArguments, FindFileResult>,
): CustomTool {
  return bindTool({
    definition: FIND_FILE_DEFINITION,
    action,
    parse(value) {
      if (
        !isRecord(value) ||
        Object.keys(value).some((key) => !["file_name", "path"].includes(key))
      ) {
        return null;
      }
      const fileName = value.file_name;
      const path = value.path;
      if (
        typeof fileName !== "string" ||
        fileName.trim().length === 0 ||
        fileName.includes("/") ||
        fileName.includes("\\") ||
        (path !== undefined && typeof path !== "string")
      ) {
        return null;
      }
      return {
        fileName,
        ...(path === undefined ? {} : { path }),
      };
    },
    serialize(result) {
      return JSON.stringify(result);
    },
    invalidArguments() {
      return JSON.stringify({
        success: false,
        operation: "find_file",
        error: { code: CUSTOM_TOOL_ERROR_CODES.invalidArguments },
      });
    },
  });
}

/**
 * Composes the list_files tool with filesystem actions.
 *
 * @param actions Filesystem actions bounded by the composed project root.
 * @returns A neutral custom tool for listing files.
 */
export function createListFilesTool(
  action: ToolAction<ListFilesArguments, ListFilesResult>,
): CustomTool {
  return bindTool({
    definition: LIST_FILES_DEFINITION,
    action,
    parse(value) {
      if (
        !isRecord(value) ||
        Object.keys(value).some((key) => !["path", "extension"].includes(key))
      ) {
        return null;
      }

      const { path, extension } = value;
      if (
        (path !== undefined && typeof path !== "string") ||
        (extension !== undefined && typeof extension !== "string")
      ) {
        return null;
      }
      return {
        ...(path === undefined ? {} : { path }),
        ...(extension === undefined ? {} : { extension }),
      };
    },
    serialize(result) {
      return JSON.stringify(result);
    },
    invalidArguments() {
      return JSON.stringify({
        success: false,
        operation: "list_files",
        error: { code: CUSTOM_TOOL_ERROR_CODES.invalidArguments },
      });
    },
  });
}
