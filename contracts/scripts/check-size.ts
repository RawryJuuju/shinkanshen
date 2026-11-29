/**
 * Deployability guard: the EVM refuses to deploy a contract whose runtime
 * bytecode exceeds EIP-170 (24,576 bytes), so a build that silently grows past
 * the limit would only fail at deployment time. Run after `hardhat build`:
 *
 *   node scripts/check-size.ts
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const EIP170_LIMIT = 24_576;
const WARN_AT = 0.9;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const contractsArtifacts = join(root, "artifacts", "contracts");

if (!existsSync(contractsArtifacts)) {
  throw new Error(`Missing ${contractsArtifacts}. Run \`hardhat build\` first.`);
}

type Row = { name: string; size: number };

const rows: Row[] = [];
for (const file of readdirSync(contractsArtifacts, { recursive: true }) as string[]) {
  if (!file.endsWith(".json") || file.endsWith(".dbg.json")) continue;

  const artifact = JSON.parse(readFileSync(join(contractsArtifacts, file), "utf8")) as {
    contractName?: string;
    deployedBytecode?: string;
  };
  const bytecode = artifact.deployedBytecode;
  if (!bytecode || bytecode === "0x") continue;

  rows.push({
    name: relative(contractsArtifacts, join(contractsArtifacts, file)).replace(/\\/g, "/"),
    size: (bytecode.length - 2) / 2,
  });
}

rows.sort((a, b) => b.size - a.size);

const overLimit = rows.filter((row) => row.size > EIP170_LIMIT);
const warnings = rows.filter((row) => row.size > EIP170_LIMIT * WARN_AT && row.size <= EIP170_LIMIT);

console.log(`Contract runtime sizes (EIP-170 limit ${EIP170_LIMIT} bytes)`);
for (const row of rows) {
  const pct = ((row.size / EIP170_LIMIT) * 100).toFixed(1);
  const flag = row.size > EIP170_LIMIT ? "FAIL" : row.size > EIP170_LIMIT * WARN_AT ? "WARN" : "ok";
  console.log(`  ${flag.padEnd(4)} ${String(row.size).padStart(6)} B ${pct.padStart(5)}%  ${row.name}`);
}

if (warnings.length > 0) {
  console.warn(`\n${warnings.length} contract(s) above ${WARN_AT * 100}% of the limit.`);
}

if (overLimit.length > 0) {
  console.error(`\n${overLimit.length} contract(s) exceed the EIP-170 limit and cannot be deployed.`);
  process.exit(1);
}
