# HytteHub

**Collaborative Hytte Trip Planning & Management Platform**

HytteHub is a private, collaborative workspace for organizing Norwegian *hytte* (cabin) trips and group getaways. It brings together trip planning, ideas, polls, topic discussions, day-by-day meal planning, mobile shopping mode, decimal-safe NOK expense splitting & debt settlement, Kanban tasks, packing checklists, Cloudinary file/receipt storage, notifications, and an append-only audit trail.

---

## Key Features

- **Authentication & Security**: Email/password registration and login (`bcryptjs` + HTTP-only JWT cookies via `jose`), email verification, password reset tokens (SHA-256 hashed), invite-based trip joining, rate limiting on auth endpoints, and Next.js 16 `proxy.ts` route protection.
- **Role-Based Access Control (RBAC)**: Strict server-side authorization for **Owner**, **Admin**, **Member**, and **Viewer** roles on every private trip operation.
- **Trip Management**: Multiple isolated trip workspaces, trip countdowns, cover images, status lifecycle (`planning`, `confirmed`, `ongoing`, `completed`, `archived`), and owner-only archive/delete controls.
- **Ideas, Polls & Discussions**:
  - Ideas with categories, statuses, reactions, comments, and one-click conversion into Tasks or Meals.
  - Polls supporting Single Choice, Multiple Choice, Yes/No, and Ranked Preference (Borda scoring), anonymous voting, vote-change toggles, closing times, and Recharts bar charts.
  - Topic-based discussion forum with pinned topics, nested replies, `@mentions`, and image attachments.
- **Meal Planning & Shopping**:
  - Day-by-day meal planner (`Europe/Oslo`, `DD.MM.YYYY`), dish suggestions with voting, reusable recipe library, automatic ingredient scaling by servings, and prominent allergy safety notes.
  - Shared shopping list with **Planning View** and mobile-first **Shopping Mode**, supermarket section grouping, duplicate merging, ingredient sync from meals, and one-click expense creation from purchased items.
- **Budget, Expenses & Settlements**:
  - Integer minor-unit accounting (`øre` for NOK) — zero floating-point rounding bugs.
  - Split methods: Equal, Custom amounts, Percentage (largest-remainder rounding), and Payer-Shared.
  - Automatic balance sheet & minimal debt settlement calculator, manual settlement recording, Recharts category charts, and MongoDB transactions (with automatic standalone fallback).
- **Tasks, Packing, Files, Notifications & Audit**:
  - Kanban + List task board, shared packing checklist, Cloudinary signed upload document & receipt library, in-app notifications with lightweight polling + Nodemailer HTML emails, and an append-only Activity Log timeline.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Radix UI / shadcn-style components, Lucide Icons, React Hook Form, Zod, Recharts, Sonner
- **Backend & DB**: Next.js Server Actions & Route Handlers (Node.js runtime), Mongoose ODM, MongoDB Atlas
- **Storage & Email**: Cloudinary (server-signed direct uploads), Nodemailer (SMTP)
- **Testing**: Vitest, `mongodb-memory-server`, Playwright

---

## 1. Local Development Setup

### Prerequisites

- **Node.js** 20+ (tested on Node 24) and **npm**
- A **MongoDB Atlas** cluster (or local MongoDB instance)
- A **Cloudinary** account (free tier works)
- An **SMTP** provider (e.g., Resend SMTP, Brevo, Postmark, Mailtrap, or Gmail App Password)

### 2. Installing Dependencies

```bash
git clone <your-repo-url>
cd hyttehub
npm install
```

### 3. Configuring MongoDB Atlas

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free M0 cluster.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow your local IP (or `0.0.0.0/0` for Vercel serverless deployments).
4. Click **Connect -> Drivers** and copy the `mongodb+srv://...` connection string.
5. Set `MONGODB_URI` and `MONGODB_DB_NAME=hyttehub` in `.env.local`.

> **Transaction Note**: MongoDB Atlas M0/dedicated replica sets support multi-document transactions for expenses and settlements automatically. If you run against a standalone local MongoDB without a replica set, `withOptionalTransaction` safely falls back to sequential writes.

### 4. Creating a Cloudinary Account

1. Create a free account at [Cloudinary](https://cloudinary.com/).
2. Open the **Dashboard** and copy your **Cloud Name**, **API Key**, and **API Secret**.
3. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env.local`.
4. Never prefix `CLOUDINARY_API_SECRET` with `NEXT_PUBLIC_`. Uploads are signed server-side at `/api/uploads/sign`.

### 5. Configuring SMTP

Configure Nodemailer SMTP variables in `.env.local`:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=HytteHub
```

> If SMTP is left unconfigured during local development, HytteHub persists all in-app notifications and invitations in MongoDB and logs a safe warning instead of failing requests.

### 6. Setting Authentication Secrets

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Generate a strong `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

Set `AUTH_URL=http://localhost:3000` and `NEXT_PUBLIC_APP_URL=http://localhost:3000`.

### 7. Running Locally

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

#### Seeding Demo Data (Development Only)

To populate a complete example hytte trip (**Påske på Geilo Hytte**) with 4 users, ideas, polls, discussions, meals, shopping items, expenses, settlements, tasks, and activity logs:

```bash
npm run seed
```

Demo accounts created by the seed script:
- **Owner**: `astrid@hyttehub.demo` / `HytteDemo123!`
- **Admin**: `henrik@hyttehub.demo` / `HytteDemo123!`
- **Member**: `ingrid@hyttehub.demo` / `HytteDemo123!`
- **Viewer**: `lars@hyttehub.demo` / `HytteDemo123!`

> The seed script refuses to run when `NODE_ENV=production`.

---

## 8. Running Tests & Quality Checks

```bash
# TypeScript strict check
npm run typecheck

# ESLint
npm run lint

# Unit & MongoDB integration tests (Vitest + mongodb-memory-server)
npm run test

# Playwright end-to-end smoke tests (requires running app or PLAYWRIGHT_BASE_URL)
npx playwright install chromium
npm run test:e2e
```

---

## 9. Building for Production

```bash
npm run build
npm run start
```

---

## 10. Pushing to GitHub

```bash
git status
git add .
git commit -m "Build HytteHub collaborative trip planning platform"
git remote add origin https://github.com/<your-username>/hyttehub.git
git branch -M main
git push -u origin main
```

---

## 11–13. Deploying to Vercel

1. Go to [Vercel](https://vercel.com/) and click **Add New -> Project**.
2. Import your GitHub `hyttehub` repository.
3. Keep the default **Next.js** framework preset (`npm run build`).
4. Add all Environment Variables from `.env.example` in **Project Settings -> Environment Variables**:
   - `MONGODB_URI`, `MONGODB_DB_NAME`
   - `AUTH_SECRET`, `AUTH_URL` (`https://your-app.vercel.app`), `NEXT_PUBLIC_APP_URL` (`https://your-app.vercel.app`)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`
   - `CRON_SECRET` (optional, protects `/api/cron/poll-reminders`)
5. Click **Deploy**.

### Vercel Cron Note

`vercel.json` includes a daily schedule (`0 8 * * *`) for `/api/cron/poll-reminders`, which sends in-app reminders for polls closing within 24 hours. Daily crons work on the **Vercel Hobby** plan (Hobby limits crons to once per day; more frequent schedules require Pro).

---

## 14. Troubleshooting

- **`MONGODB_URI environment variable is not defined`**: Ensure `.env.local` exists locally or environment variables are saved in Vercel Project Settings and redeployed.
- **Cloudinary upload returns 503**: Verify `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are all set on the server.
- **Emails not arriving**: Check `SMTP_HOST`, `SMTP_PORT` (`465` for SSL, `587` for STARTTLS), and spam folders. In-app notifications and copyable invite links always work even without SMTP.
- **MongoDB Atlas connection errors from Vercel**: Ensure **0.0.0.0/0** is whitelisted in MongoDB Atlas Network Access so serverless functions can connect.
