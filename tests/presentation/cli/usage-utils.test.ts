import { describe, expect, it } from 'vitest';
import {
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../../src/application/index.js';
import {
  formatDuration,
  formatWindow,
  getSessionUsage,
  hasAvailableLlmRequests,
  printLlmUsage,
  writeLlmUsage,
} from '../../../src/presentation/index.js';

const emptyCatalog = {
  listActiveModels: () => [],
  findActiveModel: () => undefined,
  getPrice: () => undefined,
};

describe('CLI usage utilities', () => {
  it('formats durations and windows', () => {
    expect(formatDuration(0)).toBe('0ms');
    expect(formatDuration(65_001)).toBe('1m 5s 1ms');
    expect(formatWindow(600_000)).toBe('10m');
  });

  it('reads session usage and request availability explicitly', () => {
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const limiter = new LlmUsageLimiterService({ maxRequests: 2, windowMs: 1000 });

    expect(getSessionUsage(tracker)).toEqual({
      providerRequests: 0,
      inputTokens: 0,
      outputTokens: 0,
      totalCost: 0,
    });
    expect(hasAvailableLlmRequests(limiter)).toBe(true);

    limiter.consume();
    limiter.consume();
    expect(hasAvailableLlmRequests(limiter)).toBe(false);
  });

  it('prints unknown costs as unavailable', () => {
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const limiter = new LlmUsageLimiterService({ maxRequests: 2, windowMs: 1000 });
    const lines: string[] = [];

    tracker.record({
      provider: 'test',
      model: 'unknown-model',
      providerRequests: 1,
      inputTokens: 10,
      outputTokens: 20,
    });

    printLlmUsage(limiter, tracker, (line) => lines.push(line));

    expect(lines.join('\n')).toContain('Requests sesión: 1');
    expect(lines.join('\n')).toContain('Requests últimos 1s: 0');
    expect(lines.join('\n')).toContain('Requests disponibles: 2');
    expect(lines.join('\n')).toContain('Total sesión: N/D USD');
    expect(lines.join('\n')).not.toContain('$0');
  });

  it('writes the exact per-call LLM usage block', () => {
    const lines: string[] = [];

    writeLlmUsage({
      provider: 'openai',
      model: 'test-model',
      providerRequests: 2,
      inputTokens: 12,
      outputTokens: 34,
    }, (line) => lines.push(line));

    expect(lines).toEqual([
      '-'.repeat(50),
      '🧾 Tokens Entrada: 12',
      '🧾 Tokens Salida: 34',
      '🏢 Proveedor: openai',
      '🤖 Modelo: test-model',
      '📡 Requests físicos: 2',
      '-'.repeat(50),
    ]);
  });
});
