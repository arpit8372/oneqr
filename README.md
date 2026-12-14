# Single QR

Single QR runs on Next.js and MongoDB Atlas.

## Run locally

1. Run npm ci with Node.js 20.9 or newer.
2. For a fresh setup, copy .env.example to .env.local. Set MONGODB_URI to your Atlas SRV connection string, MONGODB_DB to oneqr and APP_ORIGIN to the app origin. Allow the app server IP in Atlas. Keep database credentials server-side.
3. Run npm run dev. Creating an account signs the vendor in immediately. The email is a login identifier and does not prove mailbox ownership. Sessions expire after 14 days.
4. Admin access comes from the super_admins collection or comma-separated user IDs in ONEQR_ADMIN_IDS. A vendor needs an active plan to publish and serve public pages. Vendors submit a profile for approval. In /dashboard/admin, choose Review request, check the submitted details, set the plan and duration, then choose Approve & generate QR. This publishes the submitted version and creates the first QR together. Later saved drafts remain private until submitted.

Set the same server variables on your deployment. If local SRV lookups fail, ONEQR_NODE_DNS_SERVERS optionally supplies comma-separated DNS server addresses for the Node process.

Run npm test for tests. The optional MONGODB_TEST_URI setting enables integration tests in a disposable database on a dedicated test cluster.

## AI-assisted Google review drafts

In Page Editor, choose a business category and optionally enter a city and up to five comma-separated services. Publish the page to update the customer form. Customers select the services they used and describe their experience separately. The published business city is included automatically when set.

Draft generation checks the active published page and uses its category and selected services. MongoDB stores a per-business hash of the normalized draft in `review_fingerprints`. Case, spacing and punctuation changes count as repeats. If three attempts produce no new wording, the form asks for another detail. This covers drafts generated since the feature was enabled, excluding subsequent customer edits.

Review drafts use MongoDB rate limits and these server-only settings.

- `OPENAI_API_KEY` — OpenAI project API key.
- `OPENAI_REVIEW_MODEL` — optional model override; defaults to `gpt-6-luna`.

In Vercel, add them under the Single QR project's **Settings → Environment
Variables** for the environments you use, then redeploy. Never prefix these
secrets with `NEXT_PUBLIC_`, commit them, or paste them into chat. For local
development, put them in the ignored `.env.local` file.

Customers must explicitly agree before their rating, selected experience
details, and optional notes are sent to OpenAI. Single QR does not save review text;
the customer edits and posts the copied draft on Google themselves. Draft
generation is limited to three requests per visitor per ten-minute window.
