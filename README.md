<p align="center">
  <img src="apps/web/public/logo.svg" width="72" alt="PharmaFlow logo" />
</p>

<h1 align="center">PharmaFlow</h1>

<p align="center">
  Open-source ERP for pharma &amp; nutraceutical contract manufacturers.<br/>
  From customer inquiry to batch production to GST invoice and payment, all in one place.
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black" />
  <img alt="Express" src="https://img.shields.io/badge/API-Express-informational" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/DB-PostgreSQL-336791" />
  <a href="https://github.com/AAYUSH412/pharmaflow/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/AAYUSH412/pharmaflow/actions/workflows/ci.yml/badge.svg" /></a>
</p>

<p align="center">
  <a href="https://pharmaflow-two-flame.vercel.app"><b>Live demo</b></a> ·
  <a href="#quick-start-local">Quick start</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#deploying-free-tier">Deploy</a>
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.webp" alt="PharmaFlow dashboard" width="900" />
</p>

---

## Live demo

> **Demo:** https://pharmaflow-two-flame.vercel.app  (API: https://pharmaflow-api-ahek.onrender.com)
>
> | Role       | Email                        | Password     |
> |------------|------------------------------|--------------|
> | Admin      | `admin@pharmaflow.demo`      | `Demo@12345` |
> | Sales      | `sales@pharmaflow.demo`      | `Demo@12345` |
> | Production | `production@pharmaflow.demo` | `Demo@12345` |
> | Accounts   | `accounts@pharmaflow.demo`   | `Demo@12345` |
> | Viewer     | `viewer@pharmaflow.demo`     | `Demo@12345` |
>
> The demo runs on free tiers: the first request after a period of inactivity can take
> ~30–60 s while the API wakes up. All data is fictional and resets every night.

## Features

| Area | What you get |
|------|--------------|
| **Sales** | Customers, inquiries with follow-ups, quotations (GST-aware), quotation → invoice conversion |
| **Purchasing** | Suppliers, rate cards, purchase orders with partial deliveries, PO PDFs |
| **Inventory** | Raw materials with min/max levels, stock movements, low-stock alerts |
| **Production** | Formulations (bill of materials), batch records, QC status, equipment linkage |
| **Quality** | Packaging artwork approval workflow with versioned files, document vault with expiry alerts |
| **Equipment** | Calibration and maintenance schedules, IQ/OQ/PQ qualification status |
| **Finance** | GST invoices (CGST/SGST/IGST, rounding, amount in words), receipts and supplier payments, receivables/payables |
| **Documents** | Generated A4 PDFs for invoices, quotations and purchase orders |
| **Admin** | Role-based access (Admin, Sales, Production, Accounts, Viewer), audit log, company settings, financial-year numbering (`INV/26-27/00001`) |

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/invoices.webp" alt="GST invoices" /><br/><sub><b>Invoices</b>: GST-compliant invoices with CGST/SGST/IGST</sub> | <img src="docs/screenshots/batches.webp" alt="Batch records" /><br/><sub><b>Batches</b>: production batch records with QC status</sub> |
| <img src="docs/screenshots/raw-materials.webp" alt="Raw materials" /><br/><sub><b>Raw materials</b>: stock levels and low-stock flags</sub> | <img src="docs/screenshots/inquiries.webp" alt="Inquiries" /><br/><sub><b>Inquiries</b>: sales pipeline from first contact to won</sub> |
| <img src="docs/screenshots/purchase-orders.webp" alt="Purchase orders" /><br/><sub><b>Purchase orders</b>: supplier POs with delivery tracking</sub> | <img src="docs/screenshots/alerts.webp" alt="Alerts" /><br/><sub><b>Alerts</b>: overdue invoices, low stock, calibration due</sub> |

<details>
<summary>More screens (customers, suppliers, formulations, equipment, reports, settings…)</summary>

| | |
|---|---|
| <img src="docs/screenshots/customers.webp" alt="Customers" /><br/><sub>Customers</sub> | <img src="docs/screenshots/suppliers.webp" alt="Suppliers" /><br/><sub>Suppliers</sub> |
| <img src="docs/screenshots/quotations.webp" alt="Quotations" /><br/><sub>Quotations</sub> | <img src="docs/screenshots/payments.webp" alt="Payments" /><br/><sub>Payments</sub> |
| <img src="docs/screenshots/formulations.webp" alt="Formulations" /><br/><sub>Formulations</sub> | <img src="docs/screenshots/products.webp" alt="Products" /><br/><sub>Products</sub> |
| <img src="docs/screenshots/equipment.webp" alt="Equipment" /><br/><sub>Equipment</sub> | <img src="docs/screenshots/packaging-approvals.webp" alt="Packaging approvals" /><br/><sub>Packaging approvals</sub> |
| <img src="docs/screenshots/documents.webp" alt="Documents" /><br/><sub>Document vault</sub> | <img src="docs/screenshots/reports.webp" alt="Reports" /><br/><sub>Reports</sub> |
| <img src="docs/screenshots/users.webp" alt="Users" /><br/><sub>Users &amp; roles</sub> | <img src="docs/screenshots/audit-logs.webp" alt="Audit logs" /><br/><sub>Audit log</sub> |
| <img src="docs/screenshots/company-settings.webp" alt="Company settings" /><br/><sub>Company settings</sub> | |

</details>

## Tech stack

- **Web:** Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui, TanStack Query & Table
- **API:** Express, Prisma (PostgreSQL), JWT auth (httpOnly cookies, rotating refresh tokens), Zod, `@react-pdf/renderer`
- **Storage:** any S3-compatible object store (Neon, AWS S3, R2, MinIO) **or** local disk
- **Email:** Resend (optional, free tier; password-reset emails)
- **Tooling:** Bun workspaces, Turborepo, TypeScript

```
.
├── apps/
│   ├── api/          Express REST API (+ PDF generation, file storage)
│   └── web/          Next.js dashboard
├── packages/
│   ├── database/     Prisma schema, migrations, demo seed
│   ├── eslint-config/
│   └── typescript-config/
├── docker-compose.yml  Local PostgreSQL
├── Dockerfile          API image
├── scripts/setup.ts    One-command local setup
└── render.yaml         Render Blueprint for the API
```

## Quick start (local)

**Prerequisites:** [Bun](https://bun.sh) ≥ 1.4, Docker (for PostgreSQL), Node.js ≥ 18.

```bash
git clone https://github.com/<you>/pharmaflow.git
cd pharmaflow
bun run setup     # installs deps, creates .env files, starts Postgres, migrates, loads demo data
bun run dev       # API → http://localhost:4000, web → http://localhost:3000
```

`bun run setup` is safe to re-run. Options: `--yes` (don't ask before loading demo data), `--no-seed` (empty database).

<details>
<summary>Manual setup (what the script does)</summary>

```bash
bun install
docker compose up -d
cp packages/database/.env.example packages/database/.env.local
cp apps/api/.env.example          apps/api/.env.local   # set JWT_SECRET / JWT_REFRESH_SECRET
cp apps/web/.env.example          apps/web/.env.local
bun run --cwd packages/database db:generate
(cd packages/database && bunx dotenv -e .env.local -- prisma migrate deploy)
bun run db:seed
bun run dev
```
</details>

Sign in with `admin@pharmaflow.demo` / `Demo@12345`.

> ⚠️ `db:seed` **deletes all data** in the target database before loading the demo set.

### Useful scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Run API and web in watch mode |
| `bun run build` | Build everything |
| `bun run check-types` | Type-check all packages |
| `bun run db:migrate` | Create/apply a migration in development |
| `bun run setup` | One-command local setup |
| `bun run demo:reset` | Wipe the local database and reload demo data |
| `bun run db:studio` | Open Prisma Studio |

## Configuration

All API settings live in [`apps/api/.env.example`](apps/api/.env.example). The important ones:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | ✅ | Long random strings |
| `CLIENT_URL` | ✅ | Web app origin(s), comma-separated (CORS + reset links) |
| `STORAGE_DRIVER` | | `local` or `s3` (auto-detected if unset) |
| `API_PUBLIC_URL` | ✅ | Public URL of the API, used in file links |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET` | s3 storage | S3-compatible credentials |
| `RESEND_API_KEY` | | Enables password-reset emails ([resend.com](https://resend.com), free tier) |
| `DEMO_MODE` | | `true` for a public demo instance (see below) |

### File storage

PharmaFlow stores uploads (documents, packaging artwork, logos) and generated PDFs through a small driver interface in `apps/api/src/services/storage/`.

- **`local`**: files are written to `LOCAL_STORAGE_DIR` (default `./storage`) and served by the API at `/files/...`. Private files use HMAC-signed, expiring links. Good for a VM or Docker with a persistent volume.
- **`s3`**: one private bucket in any S3-compatible store. Private files are shared through presigned URLs, and the company logo is proxied by the API, so the bucket never needs public access. Use this on hosts with an ephemeral disk (e.g. Render's free tier).

### Running a public demo

Set `DEMO_MODE=true` on the API and `NEXT_PUBLIC_DEMO_MODE=true` on the web app. Then:

- Visitors get one-click logins for every role, and a banner explains that it's a demo.
- They can use the app normally (create inquiries, invoices, batches, generate PDFs…).
- Actions that could lock others out or be abused are blocked: register, change/reset password, user management, company settings, and file uploads.
- The `Reset demo data` GitHub Action (`.github/workflows/demo-reset.yml`) reloads the demo data every night. Add a `DEMO_DATABASE_URL` repository secret to enable it, or trigger it manually from the Actions tab.

## Deploying (free tier)

The reference deployment uses **Neon** (Postgres + object storage) + **Render** (API, Docker) + **Vercel** (web). All three have free tiers.

1. **Neon:** create a project.
   - Copy the pooled Postgres connection string.
   - Under **Object storage**, create a private bucket (e.g. `pharmaflow`), then use **Connect** to generate S3 credentials (endpoint, access key, secret).
   - Apply the schema and, optionally, the demo data:
     ```bash
     cd packages/database
     echo 'DATABASE_URL="<neon-url>"' > .env.production
     bun run db:migrate:prod
     bunx dotenv -e .env.production -- tsx prisma/seed.ts   # optional demo data
     ```
2. **API (Render):** New → Blueprint → select your fork. `render.yaml` defines the service. Fill in the prompted values: `DATABASE_URL`, JWT secrets, the `AWS_*` storage values, `API_PUBLIC_URL`, `CLIENT_URL`, and optionally `RESEND_API_KEY`.
3. **Web (Vercel):** import the repo, set **Root Directory** to `apps/web`, and add `NEXT_PUBLIC_API_URL=https://<your-api>.onrender.com`.
4. Set `CLIENT_URL` on Render to your Vercel URL and redeploy.

Cookies are sent cross-site (`SameSite=None; Secure`) in production, so both apps must be served over HTTPS.

## Contributing

Issues and pull requests are welcome. Before opening a PR, please run:

```bash
bun run check-types
bun run lint
```

## License

[MIT](LICENSE)
