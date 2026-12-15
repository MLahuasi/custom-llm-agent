import { describe, expect, it } from 'vitest';
import {
  parseLlmCatalogCsv,
} from '../../../../../src/infrastructure/adapters/persistence/index.js';

const header = 'provider,model,type,input_price_per_million,output_price_per_million,tool_calling';

describe('LLM catalog CSV reader', () => {
  it('parses BOM, quoted values, trimming and empty lines', () => {
    const rows = parseLlmCatalogCsv(
      `\ufeff${header}\n\n "openai", "gpt-test", "chat", "1.5", "", "yes" \n`,
    );

    expect(rows).toEqual([{
      provider: 'openai',
      model: 'gpt-test',
      type: 'chat',
      inputPricePerMillion: 1.5,
      outputPricePerMillion: null,
      toolCalling: true,
    }]);
  });

  it('rejects a non-exact header', () => {
    expect(() => parseLlmCatalogCsv('provider,model,type\nopenai,gpt,chat'))
      .toThrowError('La cabecera del archivo CSV del catálogo LLM no es válida.');
  });

  it('rejects negative and malformed prices', () => {
    expect(() => parseLlmCatalogCsv(`${header}\nopenai,gpt,chat,-1,2,yes`))
      .toThrowError('Una fila del archivo CSV del catálogo LLM no es válida.');
    expect(() => parseLlmCatalogCsv(`${header}\nopenai,gpt,chat,not-a-number,2,yes`))
      .toThrowError('Una fila del archivo CSV del catálogo LLM no es válida.');
  });

  it('rejects an invalid tool-calling flag', () => {
    expect(() => parseLlmCatalogCsv(`${header}\nopenai,gpt,chat,1,2,maybe`))
      .toThrowError('Una fila del archivo CSV del catálogo LLM no es válida.');
  });

  it('rejects duplicate provider, model and type identities', () => {
    const row = 'openai,gpt,chat,1,2,yes';

    expect(() => parseLlmCatalogCsv(`${header}\n${row}\n${row}`))
      .toThrowError('El catálogo LLM contiene un modelo duplicado.');
  });
});
