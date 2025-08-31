# Overview

This is a fullstack web application called "Support Toolbox" that serves as a gaming platform management system. It's designed to replace a WPF desktop application with a modern React frontend and Express.js backend. The application manages games, player accounts, and provides comprehensive audit logging with role-based access control.

The system allows users to interact with gaming APIs, manage player balances, perform transactions, and launch games across different platforms and endpoints. It includes features for bulk data import, interactive debugging console, and comprehensive data management capabilities.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript
- **UI Library**: Radix UI components with Tailwind CSS styling
- **State Management**: TanStack Query (React Query) for server state management
- **Routing**: Wouter for client-side routing
- **Form Handling**: React Hook Form with Zod validation
- **Build Tool**: Vite for development and bundling

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Authentication**: Session-based authentication using express-session
- **Password Hashing**: bcrypt for secure password storage
- **Session Storage**: In-memory store (MemoryStore) for development
- **API Design**: RESTful endpoints with JSON responses

## Database Design
- **Database**: PostgreSQL (configured for Neon serverless)
- **Schema Management**: Drizzle migrations in `/migrations` directory
- **Core Tables**:
  - `users`: User accounts with roles (viewer, contributor, admin, auditor)
  - `games`: Game catalog with codes and providers
  - `accounts`: Player accounts with endpoint and currency associations
  - `audit_logs`: Comprehensive activity tracking
  - Reference tables: `endpoints`, `currencies`, `game_providers`, `platforms`, etc.

## Authentication & Authorization
- **Session Management**: Express-session with secure cookie configuration
- **Role-Based Access Control**: Four distinct user roles with granular permissions
  - Viewer: Read-only access to games and basic operations
  - Contributor: Can add games and player accounts
  - Admin: Full system management including user administration
  - Auditor: Specialized read-only access to audit logs
- **Password Security**: bcrypt hashing with salt rounds

## Key Architectural Decisions

### Data Flow Architecture
- **Client-Server Communication**: REST API with JSON payloads
- **Real-time Updates**: Custom event system for debug console logging
- **Error Handling**: Centralized error handling with user-friendly error dialogs
- **Form Validation**: Client-side validation with Zod schemas shared between frontend and backend

### Security Patterns
- **Input Validation**: Shared Zod schemas ensure consistent validation
- **CORS Configuration**: Credentials included for session management
- **SQL Injection Prevention**: Drizzle ORM provides parameterized queries
- **Session Security**: HttpOnly cookies with environment-based secure flag

### Performance Optimizations
- **Query Caching**: TanStack Query provides automatic caching and invalidation
- **Code Splitting**: Vite handles automatic code splitting and lazy loading
- **Database Indexing**: Strategic indexes on frequently queried columns
- **Batch Operations**: Bulk import capabilities for large datasets

### Development Experience
- **Type Safety**: End-to-end TypeScript with shared schemas
- **Hot Reloading**: Vite HMR for rapid development cycles
- **Path Aliases**: Configured import paths for cleaner code organization
- **Development Tools**: Runtime error overlay and cartographer for debugging

# External Dependencies

## Core Framework Dependencies
- **@neondatabase/serverless**: Neon PostgreSQL serverless driver
- **drizzle-orm**: Type-safe ORM for database operations
- **express**: Web application framework
- **react**: Frontend UI library
- **@tanstack/react-query**: Server state management

## UI Component Libraries
- **@radix-ui/***: Comprehensive accessible UI component primitives
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Component variant management
- **lucide-react**: Icon library

## Authentication & Security
- **bcrypt**: Password hashing library
- **express-session**: Session management middleware
- **connect-pg-simple**: PostgreSQL session store
- **memorystore**: In-memory session store for development

## Form Management & Validation
- **react-hook-form**: Performant form library
- **@hookform/resolvers**: Form validation resolvers
- **zod**: Schema validation library

## Development Tools
- **vite**: Build tool and development server
- **typescript**: Static type checking
- **@replit/vite-plugin-runtime-error-modal**: Development error overlay
- **@replit/vite-plugin-cartographer**: Replit integration

## Email Service
- **@sendgrid/mail**: Email delivery service for password resets

## Data Processing
- **csv-parser**: CSV file parsing for bulk imports
- **date-fns**: Date manipulation utilities

## Routing & Navigation
- **wouter**: Lightweight client-side routing