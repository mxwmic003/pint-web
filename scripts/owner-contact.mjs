// Pint Trader's contact details for bar owners, from the repository variables OWNER_WHATSAPP and OWNER_EMAIL (GitHub ›
// Settings › Secrets and variables › Actions › Variables). Michael's to set; never in git. Used by the owner invite page
// (fill-invite.mjs) and the table-talker (vite.config.ts). A value that doesn't look right stops the build.
export function ownerContact(env = process.env) {
  const whatsapp = (env.OWNER_WHATSAPP ?? "").trim();
  const email = (env.OWNER_EMAIL ?? "").trim();
  if (whatsapp && !/^\+?[0-9 ]{8,20}$/.test(whatsapp)) throw new Error("OWNER_WHATSAPP must be a phone number like +27 82 123 4567");
  if (email && !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(email)) throw new Error("OWNER_EMAIL doesn't look like an email address");
  return { whatsapp, email };
}
