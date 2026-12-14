// Fills the owner invite's contact line (dist/list-your-prices.html) after the build, from the repository variables
// OWNER_WHATSAPP and OWNER_EMAIL (GitHub › Settings › Secrets and variables › Actions › Variables). They are Michael's
// to set and never go in git. With neither set, the page keeps "Contact details coming soon".
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { ownerContact } from "./owner-contact.mjs";

const file = "dist/list-your-prices.html";
if (!existsSync(file)) process.exit(0);

let whatsapp, email;
try { ({ whatsapp, email } = ownerContact()); } catch (e) { console.error(e.message); process.exit(1); }
if (!whatsapp && !email) process.exit(0);

const parts = [];
if (whatsapp) parts.push(`WhatsApp <a href="https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}">${whatsapp}</a>`);
if (email) parts.push(`email <a href="mailto:${email}">${email}</a>`);

const html = readFileSync(file, "utf8");
const filled = html.replace(/<!--CONTACT-->[\s\S]*?<!--\/CONTACT-->/, `Questions? ${parts.join(" · ")}`);
if (filled === html) {
  console.error("Couldn't find the CONTACT block in the invite page");
  process.exit(1);
}
writeFileSync(file, filled);
console.log("Owner invite: contact details filled in");
