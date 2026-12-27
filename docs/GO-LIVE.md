# Going live

## Before strangers use it
- [ ] A customs lawyer has answered LEGAL_TODO #7: may travellers carry goods for others for a reward?
- [ ] Terms and Privacy reviewed (they are marked DRAFT), with Cloudflare, Supabase, Resend and Google named as processors
- [ ] A real contact address for complaints is on the site

## Accounts (owner)
1. **Cloudflare**: create the account, add Workers Paid ($5/month), and buy or add the domain.
2. **Supabase**: a second project, region Mumbai. Free projects pause when idle, so use Pro once real people rely on it.
   For Google sign-in: Authentication → Providers → Google (client ID and secret), and add `<live address>/api/auth/callback`
   under Authentication → URL Configuration → Redirect URLs. In Google, add this project's callback address to the same client,
   and make sure the app is "In production". Then set `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`.
3. **Resend**: add the domain and its DNS records, then create a separate API key for live.

## Settings
Fill in `.env.live.local` (gitignored). `pnpm live:check` says what is missing or unsafe.

## Publish
1. `pnpm live:db` creates the live tables and reference data.
2. In the live Supabase project: Authentication → URL Configuration → Site URL = the live address.
3. `pnpm exec cf auth login` signs in to Cloudflare in the browser.
4. `pnpm live:deploy` publishes. Connect the domain in Cloudflare: Workers → laao → Domains.

## Right after
- [ ] Sign in with a non-owner address on a phone; the code arrives and isn't in spam
- [ ] Post a trip and a matching request from two accounts and finish a deal
- [ ] Paste a real product link: does autofill work from Cloudflare?
- [ ] Try signing up straight through the Supabase API with the public key; turn off what the app doesn't use
- [ ] Give the owner's account the admin role (see README) and open `/admin`
- [ ] Lighthouse on the live address (target 90)

Undo a bad release: Cloudflare → Workers → laao → Deployments → roll back.
