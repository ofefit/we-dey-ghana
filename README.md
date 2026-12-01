# We Dey Ghana

A remote-work matchmaking platform connecting international businesses with talented individuals in Ghana.

## Status

Phase 1 (core marketplace) in progress. The app scaffold is in place: Next.js, TypeScript, Zod-validated configuration, a shared error model, a health check endpoint, and tests. Database schema and feature modules come next.

## Commands

```
npm install
npm run dev        # local development server at http://localhost:3100
npm run typecheck  # TypeScript checks
npm test           # unit tests
npm run build      # production build
```

## Project layout

```
docs/                  Decision log and plans
src/modules/           Feature modules (one folder per domain)
  identity/            Sign-up, login, roles, verification
  talent/              Talent profiles, resumes, skills
  clients/             Client organisations and accounts
  jobs/                Job posts and listing fees
  applications/        Applications and shortlisting
  agents/              AI agent definitions, actions, and audit log
  admin/               Founder review queue and escalations
src/shared/            Cross-cutting code (errors, config, validation, logging)
```

## Working agreements

- Plan before code: no implementation until the plan is approved.
- Synthetic data only during closed development.
- Secrets live in `.env` (ignored by git). Use `.env.example` as the template.
