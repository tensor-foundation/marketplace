#!/usr/bin/env node
// Fails if a Cargo.lock has a crates.io version that is younger than `global-min-publish-age` in
// .cargo/config.toml. Cargo only applies that setting when it picks a version. It accepts anything
// that is already in a lockfile, and versions before 1.100 ignore the setting.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const CRATES_IO = "registry+https://github.com/rust-lang/crates.io-index";
const DAY = 24 * 60 * 60 * 1000;

// Versions that may be younger, like "syn 2.0.87". Only for security fixes that cannot wait. Say why
// next to the entry, and remove it once the version is old enough.
const EXCEPTIONS = [];

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const config = readFileSync(".cargo/config.toml", "utf8");
const minDays = Number(
  config.match(/^global-min-publish-age = "(\d+) days"$/m)?.[1],
);
if (!minDays) {
  throw new Error(
    "global-min-publish-age in .cargo/config.toml must be a number of days",
  );
}

// "name version" -> the lockfiles that contain it
const locked = new Map();
const lockfiles = execFileSync("git", ["ls-files", "*Cargo.lock"], {
  encoding: "utf8",
});
for (const lockfile of lockfiles.trim().split("\n")) {
  for (const entry of readFileSync(lockfile, "utf8").split("[[package]]")) {
    const field = (key) =>
      entry.match(new RegExp(`^${key} = "(.+)"$`, "m"))?.[1];
    if (field("source") !== CRATES_IO) continue;
    const crate = `${field("name")} ${field("version")}`;
    locked.set(crate, [...(locked.get(crate) ?? []), lockfile]);
  }
}
for (const crate of EXCEPTIONS) locked.delete(crate);
if (locked.size === 0)
  throw new Error("No crates.io versions found in any Cargo.lock");

// https://doc.rust-lang.org/cargo/reference/registry-index.html#index-files
function indexUrl(name) {
  const short = { 1: "1", 2: "2", 3: `3/${name[0]}` };
  const folder =
    short[name.length] ?? `${name.slice(0, 2)}/${name.slice(2, 4)}`;
  return `https://index.crates.io/${folder}/${name}`.toLowerCase();
}

// Returns { version: publish date } for every version of a crate.
async function publishDates(name) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(indexUrl(name));
      if (!response.ok)
        throw new Error(`${indexUrl(name)} returned ${response.status}`);
      const versions = (await response.text()).trim().split("\n");
      return Object.fromEntries(
        versions
          .map((line) => JSON.parse(line))
          .map(({ vers, pubtime }) => [vers, pubtime]),
      );
    } catch (error) {
      if (attempt === 4) throw error;
      await sleep(attempt * 1000);
    }
  }
}

const dates = new Map();
const names = [
  ...new Set([...locked.keys()].map((crate) => crate.split(" ")[0])),
];
while (names.length > 0) {
  const batch = names.splice(0, 20);
  await Promise.all(
    batch.map(async (name) => dates.set(name, await publishDates(name))),
  );
}

const problems = [];
for (const [crate, files] of locked) {
  const [name, version] = crate.split(" ");
  const published = dates.get(name)[version];
  const age = Date.now() - Date.parse(published);
  // An unknown version or date gives NaN, which fails this comparison too.
  if (!(age >= minDays * DAY)) {
    problems.push(
      `${crate}, published ${published ?? "never"} (${files.join(", ")})`,
    );
  }
}

if (problems.length > 0) {
  console.error(
    `Not on crates.io for ${minDays} days yet:\n  ${problems.join("\n  ")}`,
  );
  process.exit(1);
}
console.log(
  `Checked ${locked.size} crate versions. All of them are at least ${minDays} days old.`,
);
