// Make every value the site editor needs in Vercel, in one file, and open it in Notepad.
//
//   node scripts/make-env.mjs                 asks for each editor's name and email
//   node scripts/make-env.mjs --out <file>    writes somewhere other than the Desktop
//
// Makes a password for each editor (only its hash goes into Vercel) and a SESSION_SECRET.
// The GitHub token is left blank for you to paste in. The file holds secrets: copy the values
// into Vercel, then delete it.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../api/_lib/auth.js";

const REPO = "drage5232-source/Rainz-Visual-Edit";
const outArg = process.argv.indexOf("--out");
const desktop = [join(homedir(), "Desktop"), join(homedir(), "OneDrive", "Desktop")].find((d) => existsSync(d)) ?? homedir();
const OUT = outArg > 0 ? process.argv[outArg + 1] : join(desktop, "rainz-vercel.env");

// Reads line by line, so answers can also be piped in.
const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();
const ask = async (question) => {
  process.stdout.write(question);
  const { value } = await lines.next();
  return (value ?? "").trim();
};

// 4 groups of 5 letters and digits, without look-alikes (0/O, 1/l/I): easy to type, hard to guess.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const makePassword = () => Array.from(randomBytes(20), (b) => ALPHABET[b % ALPHABET.length]).join("").match(/.{5}/g).join("-");

console.log("\nOne login per person. Press Enter on an empty name when you're done.\n");
const editors = [];
for (;;) {
  const name = await ask(`Name ${editors.length ? "(or Enter to finish)" : "(e.g. Erika)"}: `);
  if (!name) {
    if (editors.length) break;
    continue;
  }
  const email = (await ask("Email used to log in: ")).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.log("That email doesn't look right, let's try that person again.\n");
    continue;
  }
  if (editors.some((e) => e.email === email)) {
    console.log("That email is already in the list.\n");
    continue;
  }
  const password = makePassword();
  editors.push({ name, email, password, hash: await hashPassword(password) });
  console.log(`Added ${name}.\n`);
}
rl.close();

const file = `# Site editor settings for Vercel: Project > Settings > Environment Variables.
# Add each one below for Production and Preview, then redeploy.
# This file holds secrets. When they're in Vercel, delete this file.
#
# PASSWORDS: not for Vercel. Give each person theirs privately, then delete these lines.
${editors.map((e) => `#   ${e.name} <${e.email}>: ${e.password}`).join("\n")}

GITHUB_REPO=${REPO}

# Paste your new fine-grained GitHub token after the = (Contents: Read and write, this repository only).
GITHUB_TOKEN=

SESSION_SECRET=${randomBytes(32).toString("base64url")}

EDITORS=${JSON.stringify(editors.map(({ name, email, hash }) => ({ name, email, hash })))}
`;
writeFileSync(OUT, file.replace(/\n/g, "\r\n"));
console.log(`Saved: ${OUT}`);
if (!process.argv.includes("--no-open")) spawn("notepad.exe", [OUT], { detached: true, stdio: "ignore" }).unref();
