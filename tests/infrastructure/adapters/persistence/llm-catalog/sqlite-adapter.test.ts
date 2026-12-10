import Database from 'better-sqlite3';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ImportLlmCatalogUseCase } from '../../../../../src/application/index.js';
import { SqliteLlmCatalogAdapter } from '../../../../../src/infrastructure/adapters/persistence/index.js';

const temporaryDirectories: string[] = [];
const seedHeader = 'provider,model,type,input_price_per_million,output_price_per_million,tool_calling';

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function createFixture(): { directory: string; databasePath: string; seedPath: string } {
  const directory = mkdtempSync(join(tmpdir(), 'llm-catalog-test-'));
  temporaryDirectories.push(directory);
  return {
    directory,
    databasePath: join(directory, 'catalog.sqlite'),
    seedPath: join(directory, 'seed.csv'),
  };
}

function writeSeed(seedPath: string, model = 'gpt-seed'): void {
  writeFileSync(
    seedPath,
    `${seedHeader}\nopenai,${model},chat,1,2,yes\nopenai,text-embedding-3-small,embedding,,,no`,
    'utf8',
  );
}

function metadata(sourcePath: string) {
  return {
    version: 1,
    importedAt: '2026-12-08T00:00:00.000Z',
    sourcePath,
    contentHash: 'test-hash',
  };
}

describe('SQLite LLM catalog adapter', () => {
  it('creates the schema and seeds a new database only once', () => {
    const fixture = createFixture();
    writeSeed(fixture.seedPath);

    const first = new SqliteLlmCatalogAdapter(fixture.databasePath, fixture.seedPath);
    expect(first.listActiveModels()).toHaveLength(2);
    first.close();

    writeFileSync(fixture.seedPath, 'invalid seed', 'utf8');
    const second = new SqliteLlmCatalogAdapter(fixture.databasePath, fixture.seedPath);
    expect(second.listActiveModels()).toHaveLength(2);
    second.close();
  });

  it('deactivates omitted models without physically deleting them', () => {
    const fixture = createFixture();
    writeSeed(fixture.seedPath);
    const adapter = new SqliteLlmCatalogAdapter(fixture.databasePath, fixture.seedPath);

    const plan = adapter.planSnapshot([
      {
        provider: 'openai',
        model: 'gpt-seed',
        type: 'chat',
        inputPricePerMillion: 3,
         outputPricePerMillion: 4,
         toolCalling: true,
      },
    ], metadata('updated.csv'));
    expect(plan.changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'updated', model: 'gpt-seed' }),
      expect.objectContaining({ type: 'deactivated', model: 'text-embedding-3-small' }),
    ]));
    adapter.applySnapshot(plan);
    adapter.close();

    const database = new Database(fixture.databasePath);
    expect(database.prepare(
      'SELECT COUNT(*) AS count FROM llm_models WHERE provider = ? AND model = ?',
    ).get('openai', 'text-embedding-3-small')).toEqual({ count: 1 });
    database.close();
  });

  it('returns a cancellation preview without changing models or snapshot state', () => {
    const fixture = createFixture();
    writeSeed(fixture.seedPath);
    const adapter = new SqliteLlmCatalogAdapter(fixture.databasePath, fixture.seedPath);
    const importer = new ImportLlmCatalogUseCase(adapter);
    const beforeDatabase = new Database(fixture.databasePath);
    const before = beforeDatabase
      .prepare('SELECT snapshot_version, content_hash FROM llm_catalog_state WHERE id = 1')
      .get();
    beforeDatabase.close();

    const result = importer.execute({
      rows: [{
        provider: 'openai',
        model: 'gpt-cancelled',
        type: 'chat',
        inputPricePerMillion: 3,
         outputPricePerMillion: 4,
         toolCalling: true,
      }],
      metadata: metadata('cancelled.csv'),
      confirmed: false,
    });

    const afterDatabase = new Database(fixture.databasePath);
    const after = afterDatabase
      .prepare('SELECT snapshot_version, content_hash FROM llm_catalog_state WHERE id = 1')
      .get();
    afterDatabase.close();
    expect(result).toMatchObject({ applied: false, cancelled: true });
    expect(result.summary).toMatchObject({ added: 1, deactivated: 2 });
    expect(adapter.findActiveModel('openai', 'gpt-cancelled', 'chat')).toBeUndefined();
    expect(after).toEqual(before);
    adapter.close();
  });

  it('rolls back model writes when state persistence fails', () => {
    const fixture = createFixture();
    writeSeed(fixture.seedPath);
    const adapter = new SqliteLlmCatalogAdapter(fixture.databasePath, fixture.seedPath);
    const plan = adapter.planSnapshot([
      {
        provider: 'openai',
        model: 'gpt-new',
        type: 'chat',
        inputPricePerMillion: 1,
         outputPricePerMillion: 2,
         toolCalling: true,
      },
    ], { ...metadata('broken.csv'), sourcePath: null as unknown as string });

    expect(() => adapter.applySnapshot(plan)).toThrow();
    expect(adapter.findActiveModel('openai', 'gpt-new', 'chat')).toBeUndefined();
    expect(adapter.findActiveModel('openai', 'gpt-seed', 'chat')).toBeDefined();
    adapter.close();
  });
});
