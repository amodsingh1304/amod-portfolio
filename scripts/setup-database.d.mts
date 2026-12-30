export function tablesIn(schema: string): string[];
export function setUpDatabase(
  run: (sql: string) => Promise<unknown[]>,
  schema: string,
): Promise<string[] | null>;
