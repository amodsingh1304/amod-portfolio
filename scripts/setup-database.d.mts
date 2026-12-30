export function setUpDatabase(
  run: (sql: string) => Promise<unknown[]>,
  schema: string,
): Promise<string[] | null>;
