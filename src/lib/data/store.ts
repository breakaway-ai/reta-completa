import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataMode, hasServiceRole } from "@/lib/env";
import { seedData } from "./seed";
import type { Data } from "@/lib/domain/model";

const FILE = path.join(process.cwd(), ".data", "reta.json");

let chain: Promise<unknown> = Promise.resolve();

async function load(): Promise<Data> {
  try {
    const raw = await readFile(FILE, "utf8");
    return JSON.parse(raw) as Data;
  } catch {
    return seedData();
  }
}

async function save(data: Data): Promise<void> {
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(data, null, 2));
}

/** Serializes every mutation in this process. Supabase webhooks use the SQL function. */
export function withData<T>(fn: (data: Data) => Promise<T> | T): Promise<T> {
  if (dataMode() === "supabase") {
    return import("./remote").then((mod) => mod.withRemote(fn));
  }
  const run = chain.then(async () => {
    const draft = structuredClone(await load());
    const result = await fn(draft);
    await save(draft);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function readData(): Promise<Data> {
  if (dataMode() === "supabase") {
    const { loadAll } = await import("./remote");
    if (!hasServiceRole()) {
      const { supabaseServer } = await import("@/lib/auth/current");
      return loadAll(await supabaseServer());
    }
    return loadAll();
  }
  return structuredClone(await load());
}
