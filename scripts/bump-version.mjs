import { readFileSync, writeFileSync } from "node:fs";

const [kind = "patch", ...extra] = process.argv.slice(2);
const index = ["major", "minor", "patch"].indexOf(kind);
if (index < 0 || extra.length) {
  console.error("Usage: pnpm version:bump [patch|minor|major]");
  process.exit(1);
}

const read = file => JSON.parse(readFileSync(file, "utf8"));
const pkg = read("package.json");
const lock = read("package-lock.json");
const current = pkg.version;
if (!/^\d+\.\d+\.\d+$/.test(current) ||
    lock.version !== current || lock.packages[""].version !== current) {
  throw new Error("Expected matching major.minor.patch versions in package.json and package-lock.json.");
}

const parts = current.split(".").map(Number);
parts[index]++;
parts.fill(0, index + 1);
const next = parts.join(".");
pkg.version = lock.version = lock.packages[""].version = next;
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
save("package.json", pkg);
save("package-lock.json", lock);
console.log(`Daymark ${current} → ${next}`);
