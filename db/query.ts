import type postgres from 'postgres';

export type QueryResult<T = Record<string, unknown>> = {
  results: T[];
  meta: { changes: number };
};

// Preserve bound queries without interpolating any user input into SQL.
export function compileParameters(query: string, values: unknown[]) {
  let position = 0;
  const tokens = query.match(/'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/|\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$[\s\S]*?\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$|\?|[^'"?/$-]+|./g) ?? [];
  const text = tokens.map((token) => token === '?' ? '$' + (++position) : token).join('');
  if (position !== values.length) throw new Error('Database parameter count mismatch.');
  if (values.some((value) => value === undefined)) throw new Error('Undefined database parameter.');
  return text;
}

class Statement {
  private query: string;
  private values: unknown[];
  private getClient: () => postgres.Sql;

  constructor(getClient: () => postgres.Sql, query: string, values: unknown[] = []) {
    this.getClient = getClient;
    this.query = query;
    this.values = values;
  }

  bind(...values: unknown[]) {
    return new Statement(this.getClient, this.query, values);
  }

  async execute<T>(client: postgres.Sql | postgres.TransactionSql): Promise<QueryResult<T>> {
    const query = compileParameters(this.query, this.values);
    try {
      const rows = await client.unsafe(query, this.values as postgres.ParameterOrJSON<never>[]);
      return { results: Array.from(rows) as T[], meta: { changes: rows.count } };
    } catch {
      // Driver errors can contain bound passwords, tokens, resume text or URLs.
      throw new Error('Database operation failed. Check server database configuration and migrations.');
    }
  }

  all<T = Record<string, unknown>>() {
    return this.execute<T>(this.getClient());
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    return (await this.all<T>()).results[0] ?? null;
  }

  run() {
    return this.all();
  }
}

export function createDatabase(getClient: () => postgres.Sql) {
  return {
    prepare: (query: string) => new Statement(getClient, query),
    async batch<T = Record<string, unknown>>(statements: Statement[]): Promise<QueryResult<T>[]> {
      if (!statements.length) return [];
      try {
        return await getClient().begin(async (transaction) => {
          const results: QueryResult<T>[] = [];
          for (const statement of statements) results.push(await statement.execute<T>(transaction));
          return results;
        }) as QueryResult<T>[];
      } catch {
        throw new Error('Database transaction failed. No changes from this batch were saved.');
      }
    },
  };
}
