# Skedul

Skedul is a constraint-aware timetable management application for primary and secondary schools in Nigeria. It provides school workspaces, resource management, smart timetable generation, conflict diagnostics, spreadsheet editing, and Excel/CSV export.

## Features

- Multi-school account and school workspace management
- Primary and secondary school setup
- Classes, subjects, teachers, rooms, and subject allocations
- Constraint management for unavailable slots, reservations, fixed lessons, school events, and daily load limits
- Constraint-aware timetable generation with locked-lesson support
- Live conflict checks and generation diagnostics
- Interactive timetable spreadsheet with locked and editable entries
- Excel exports for master, class, teacher, and diagnostics views
- CSV export
- Demo school with sample Nigerian curriculum data

## Tech Stack

- [Next.js](https://nextjs.org/) 16 / App Router
- [React](https://react.dev/) 19
- [TypeScript](https://www.typescriptlang.org/)
- [PostgreSQL](https://www.postgresql.org/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Zod](https://zod.dev/)
- [xlsx](https://sheetjs.com/)

## Prerequisites

- Node.js 20 or newer
- npm
- PostgreSQL

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a PostgreSQL database.

3. Create a `.env.local` file in the project root:

   ```env
   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
   ```

   Replace the values with your PostgreSQL connection details.

4. Apply the Drizzle schema:

   ```bash
   npx drizzle-kit push
   ```

   The database credentials in `drizzle.config.json` are currently also used by Drizzle Kit. Update that file if its configured database URL differs from `DATABASE_URL`.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Demo School

The app can create and populate a demo school from the landing page or demo authentication flow. The demo account credentials defined by the seed service are:

- Email: `admin@greenfield.edu.ng`
- Password: `demo1234`

If you use the demo credentials in a shared or public environment, change or disable them before deployment.

## Available Commands

```bash
npm run dev      # Start the Next.js development server
npm run build    # Create a production build
npm run start    # Run the production build
npm run lint     # Run ESLint
npm run typecheck # Run TypeScript without emitting files
```

## Project Structure

```text
src/
  app/          # Pages, layouts, API routes, and application UI
  components/   # Shared React components
  db/           # Drizzle database client and schema
  lib/          # Authentication, scheduler, export, validation, and utilities
```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by the application |

## Production Notes

- Supply a production PostgreSQL connection string through `DATABASE_URL`.
- Run the schema migration or push step against the production database before starting the app.
- Review authentication cookie and session settings for the target HTTPS deployment.
- Keep demo credentials disabled or replaced in public deployments.
