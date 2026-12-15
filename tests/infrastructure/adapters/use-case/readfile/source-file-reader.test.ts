import { describe, expect, it } from 'vitest';
import { FixedSourceFileReader } from '../../../../../src/infrastructure/adapters/use-case/readfile/index.js';

describe('FixedSourceFileReader', () => {
  it('reads the versioned source asset and returns only its relative identity', async () => {
    const file = await new FixedSourceFileReader().read();

    expect(file.fileName).toBe('rest-api.service.cs');
    expect(file.filePath).toBe('data/code-review/rest-api.service.cs');
    expect(file.content).toContain('public class RestApiService');
    expect(file.content).toContain('public async Task<bool> DeleteItemAsync');
    expect(file.content.length).toBeGreaterThan(0);
  });
});
