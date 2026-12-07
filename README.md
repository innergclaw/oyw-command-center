# OYW Command Center

GitHub Pages serves `docs/`. Supabase Auth verifies accounts. A single authenticated PostgreSQL endpoint enforces workspace membership and action permissions. No private client names, files or invoices belong in the Pages repository. The interactive demo at /demo/ uses separate, fictional browser-local data. It can switch between administrator, team member, and two client views without reaching a live API.

## Opening the agency

1. The owner must confirm which verified OwnYourWeb identity will administer the agency. A trusted database operator checks its immutable Auth user ID against the verified email, then inserts that ID into `oywcc.admins(uid)`. Never grant the first user administrator access automatically.
2. Sign in, open **Client work**, and select the client. Use **Access** to grant a verified account the Client or Team Member role. Share the app URL directly. A grant is pending until the verified account first signs in. Registration and password recovery use the existing OwnYourWeb portal. Closing or reloading the app requires a new sign-in; tokens are deliberately kept out of browser storage.
3. Administrators manage projects, membership, assignment, billing and content. Team members work across their assigned client workspaces but cannot read billing. Project assignment records responsibility; it does not grant access to another workspace. Clients can read their work, request support and submit approval decisions. Revocation applies to the next server request.
4. Add a new proof to the same project for each revision round. Old decisions remain on the original version. Content dates are a schedule for approval, not automatic social publishing. Activity is in-app; opening Activity refreshes the latest notifications.

## Operations

- `db/install.sql` is the final schema for a fresh installation. Do not re-run it over an existing installation. Scoped records and image bytes reside in the private `oywcc` schema. Images are limited to JPG/PNG and 3 MiB. File retrieval requires the same server-side workspace checks as a project read.
- `tests/permissions.sql` exercises the real database function with transaction-scoped synthetic identities. It checks project assignment, update, upload, revision, scheduled content, manual payment, support, cross-client isolation, team finance restrictions and revocation. It ends with ROLLBACK. Run against staging for routine checks.
- Change public branding in `docs/brand.js` and the design tokens in `docs/style.css`. Deploy a separate backend and Auth configuration for a separately licensed agency. This deployment is one agency with isolated client workspaces, not a multi-agency administrative service.
- Billing is a manual USD ledger. Marking an invoice paid records a payment once. Monthly plans record an agreement, not a payment authorization. Do not enter card details. Stripe Checkout, recurring collection and verified idempotent webhooks require a merchant account, server-only credentials and a separate integration before accepting payments.
- Email delivery of project notifications, social-network publishing, automated billing, file malware scanning, a restore drill, and a formal security review are not part of this release. Verify Supabase retention, backup coverage, account recovery and email deliverability before relying on this as the sole copy of client work.
- The locally bundled Supabase browser SDK is distributed under the license in `docs/vendor/`. No runtime CDN dependency.

## Interactive demo source

Build with Node 24: `cd demo-source && npm ci && npm test && APPDEPLOY_VITE_OUT_DIR=../docs/demo npm run build`. Only fictional sample data and browser-local changes are used in this route.
