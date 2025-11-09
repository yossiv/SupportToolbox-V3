# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

"Support Toolbox" is a fullstack gaming platform management system built with React/TypeScript frontend and Express.js backend. It manages games, player accounts, and provides comprehensive audit logging with role-based access control. The application replaces a legacy WPF desktop application.

## Development Commands

### Running the Application
```bash
# Development mode (with hot reload)
npm run dev

# Production build
npm run build

# Production start
npm run start

# Type checking
npm run check
```

### Database Operations
```bash
# Push database schema changes to PostgreSQL
npm run db:push

# Note: Migrations are stored in ./migrations directory
# Database configuration is in drizzle.config.ts
```

### Testing
This project does not currently have a test suite configured.

## Architecture Overview

### Project Structure
```
/client              - React frontend application
  /src
    /pages           - Page components (Games, Login, Administration, etc.)
    /components      - Reusable UI components
      /ui            - Radix UI primitives
    /lib             - Utility functions and configurations
/server              - Express.js backend
  index.ts           - Application entry point and middleware setup
  routes.ts          - API route definitions and authentication logic
  storage.ts         - IStorage interface definition
  dbStorage.ts       - DatabaseStorage implementation for PostgreSQL
  samlAuth.ts        - SAML authentication configuration
  emailService.ts    - SendGrid email service integration
  vite.ts            - Vite dev server integration
/shared              - Code shared between frontend and backend
  schema.ts          - Drizzle ORM schema definitions and Zod validation schemas
/migrations          - Drizzle database migrations
/attached_assets     - Static assets
```

### Key Architectural Patterns

**Storage Layer Abstraction**: The application uses an `IStorage` interface defined in `server/storage.ts` with the actual PostgreSQL implementation in `server/dbStorage.ts`. This abstraction allows swapping storage implementations without changing route logic.

**Shared Schema Validation**: Zod schemas in `shared/schema.ts` are used for both:
- Drizzle ORM table definitions (using `pgTable`)
- Request/response validation (using `createInsertSchema` from drizzle-zod)
- TypeScript type inference for type safety across frontend and backend

**Session-Based Authentication**: The application supports two authentication methods:
1. Traditional username/password authentication with bcrypt
2. SAML SSO (configurable via Admin panel or environment variables)

Both methods store user information in `req.session` using express-session with MemoryStore in development. Session data includes either `userId` and `user` (legacy auth) or `samlUser` (SAML auth).

**Role-Based Access Control**: Five user roles with hierarchical permissions:
- `super_admin`: Full system access including sensitive admin settings
- `admin`: Full system management including user administration
- `contributor`: Can add games and player accounts
- `auditor`: Read-only access to audit logs
- `viewer`: Read-only access to games and basic operations

Role checks are enforced via `requireRole()` middleware in `server/routes.ts` and client-side permission checks in `client/src/lib/auth.ts`.

**Dynamic Role Mapping**: SAML groups can be mapped to application roles using the `roles` and `roleGroupMappings` tables. When a user authenticates via SAML, their Okta groups are matched against configured mappings to assign the appropriate role.

### Database Schema

The PostgreSQL database uses Drizzle ORM with these core tables:
- `users`: User accounts with hashed passwords and roles
- `games`: Game catalog with codes and providers
- `accounts`: Player accounts with endpoint and currency associations
- `audit_logs`: Comprehensive activity tracking with userId, actionType, entityType
- `game_providers`, `endpoints`, `currencies`, `platforms`, `languages`, etc.: Reference data tables
- `saml_settings`: SAML SSO configuration (metadataUrl, ssoUrl, certificate, etc.)
- `notification_settings`: Webhook configuration for notifications (deprecated)
- `webhooks`: Webhook endpoints and event subscriptions for audit log notifications
- `roles`: Custom role definitions with hierarchical permissions
- `role_group_mappings`: Maps SAML groups to application roles
- `session_settings`: Session timeout and security configuration

All schemas are defined in `shared/schema.ts` using Drizzle's `pgTable` syntax.

### Frontend Architecture

**Routing**: Uses Wouter for lightweight client-side routing. Routes are defined in `client/src/App.tsx` with `ProtectedRoute` wrapper components that check authentication and role permissions.

**State Management**: TanStack Query (React Query) handles all server state with automatic caching and invalidation. Query client is configured in `client/src/lib/queryClient.ts`.

**Path Aliases**: TypeScript path aliases are configured in `tsconfig.json` and `vite.config.ts`:
- `@/*` → `./client/src/*`
- `@shared/*` → `./shared/*`
- `@assets/*` → `./attached_assets/*` (Vite only)

**UI Components**: Uses Radix UI primitives styled with Tailwind CSS. Component variants are managed with `class-variance-authority`. All UI primitives are in `client/src/components/ui/`.

### Backend Architecture

**Entry Point**: `server/index.ts` initializes Express app, sets up middleware, and starts the HTTP server on port 5000.

**Middleware Stack** (in order):
1. JSON and URL-encoded body parsing
2. Request/response logging middleware
3. Session middleware (express-session with MemoryStore)
4. Passport initialization
5. Route handlers (via `registerRoutes()`)
6. Error handling middleware
7. Vite dev server (development) or static file serving (production)

**Authentication Flow**:
- Traditional: POST `/api/login` → validate credentials → store in session → redirect
- SAML: GET `/auth/saml` → Okta login → POST `/auth/saml/callback` → create/update user → store in session → redirect

**API Conventions**:
- All API routes are prefixed with `/api`
- Authentication required endpoints use `requireAuth` middleware
- Role-restricted endpoints use `requireRole(['role1', 'role2'])` middleware
- Audit logging is performed via `logAudit()` helper for all data mutations
- Webhooks are automatically triggered for audit events (handled asynchronously via `webhookService.ts`)

### SAML Configuration

SAML authentication can be configured in two ways:
1. **Database configuration** (preferred): Via Admin → SAML Settings panel
2. **Environment variables** (fallback): `OKTA_SAML_SSO_URL` and `OKTA_SAML_CERT`

The SAML implementation in `server/samlAuth.ts` dynamically loads configuration and supports:
- Auto-provisioning of new users
- Group-based role mapping via `roleGroupMappings`
- Metadata endpoint at `/auth/saml/metadata` for IdP setup
- Test authentication endpoint for validating configuration

## Environment Variables

Required:
- `DATABASE_URL`: PostgreSQL connection string (Neon serverless format)

Optional:
- `SESSION_SECRET`: Session encryption key (defaults to "your-secret-key")
- `NODE_ENV`: Set to "production" for production builds
- `SENDGRID_API_KEY`: For email password reset functionality
- `OKTA_SAML_SSO_URL`: SAML IdP SSO URL (if not using database config)
- `OKTA_SAML_CERT`: SAML IdP certificate (if not using database config)

## Important Implementation Notes

### Authentication Implementation
- Session storage currently uses in-memory MemoryStore which loses sessions on restart
- For production, use `connect-pg-simple` (already imported but not configured) to persist sessions in PostgreSQL
- Password reset tokens are stored in memory and will be lost on restart

### SAML Integration
- The application is designed to run on Replit with dynamic domain detection
- `REPLIT_DEV_DOMAIN` environment variable is used to construct callback URLs
- Metadata endpoint URL must match the domain configured in Okta

### Storage Pattern
- Always use the `storage` object imported from `server/storage.ts`
- Never import `db` directly from `server/db.ts` in route handlers
- The storage abstraction allows for easier testing and implementation swapping

### Bulk Import Scripts
Two standalone Node.js scripts exist in the project root for importing data:
- `import_accounts.js`: CSV import for player accounts (reads CSV files and bulk inserts into database)
- `bulk_import_accounts.js`: Programmatic bulk account creation script

These scripts run independently of the main application and connect directly to the database. They are typically executed via `node import_accounts.js` or `node bulk_import_accounts.js`.

### Webhook Notifications
The application includes a webhook notification system (`server/webhookService.ts`) that automatically sends HTTP POST requests to configured webhook endpoints when audit events occur. Features include:
- Support for generic webhooks (JSON payload)
- Microsoft Teams adaptive card formatting
- Power Automate webhook compatibility
- Event filtering and retry logic
- Test webhook functionality for validation

## Database Schema Updates

When modifying the database schema:
1. Edit the table definitions in `shared/schema.ts`
2. Run `npm run check` to verify TypeScript types
3. Run `npm run db:push` to apply changes to the database
4. Drizzle Kit will generate migrations in the `./migrations` directory

Note: `db:push` directly modifies the database schema. For production, consider using `drizzle-kit generate` and `drizzle-kit migrate` for safer migration management.
