// Make a site-editor account for the EDITORS setting in Vercel.
//
//   node scripts/add-editor.mjs            asks for a name and email, makes a strong password
//   node scripts/add-editor.mjs --secret   makes a value for SESSION_SECRET
//
// The password is shown once, here on your screen; only its hash goes into Vercel.
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../api/_lib/auth.js";

if (process.argv.includes("--secret")) {
  console.log(`\nSESSION_SECRET value (keep it private):\n\n${randomBytes(32).toString("base64url")}\n`);
  process.exit(0);
}

// Reads line by line, so answers can also be piped in.
const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();
const ask = async (question) => {
  process.stdout.write(question);
  const { value } = await lines.next();
  return (value ?? "").trim();
};
const name = await ask("Name shown in the history (e.g. Erika): ");
const email = (await ask("Email used to log in: ")).toLowerCase();
const advanced = /^y/i.test(await ask("Advanced SEO (custom structured data)? y/N: "));
rl.close();
if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Please give a name and a valid email.");
  process.exit(1);
}

// 4 groups of 5 letters and digits, without look-alikes (0/O, 1/l/I): easy to type, hard to guess.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const bytes = randomBytes(20);
const password = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length])
  .join("")
  .match(/.{5}/g)
  .join("-");

const entry = { name, email, hash: await hashPassword(password), ...(advanced ? { advanced: true } : {}) };
console.log(`
Password for ${email} (shown only now, send it privately):

    ${password}

Add this account to the EDITORS setting in Vercel. EDITORS is a list, so with two people it looks like
[ {...first account...}, {...second account...} ]

${JSON.stringify(entry)}
`);
