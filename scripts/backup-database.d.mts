type Run = (sql: string) => Promise<unknown[]>;
type Copy = Record<string, Record<string, unknown>[]>;
export function readTables(run: Run, tables: string[]): Promise<Copy>;
export function restoreTables(
  run: Run,
  tables: string[],
  copy: Copy,
): Promise<Record<string, { added: number; leftOut: number }>>;
