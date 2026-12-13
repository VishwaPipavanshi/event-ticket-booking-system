# Event Ticket Booking System

A full-stack Event Ticket Booking System built as a hybrid modular monolith.

## Project Overview

The application will allow customers to register, authenticate, browse events,
book tickets, and manage their bookings. Administrators will use a separate
authentication flow with approval-based access and role-based permissions.

Phase 2 provides the development environment and CI/CD templates only. Customer
authentication, event management, booking functionality, and admin dashboards
are intentionally not implemented yet.

## Technology Stack

### Frontend

- React with TypeScript
- Vite
- Tailwind CSS
- Vitest and React Testing Library
- ESLint
- npm

### Backend

- Python 3.12 target (the existing local Python may be used for validation)
- FastAPI
- PyMongo
- Pytest and HTTPX
- Ruff
- JWT authentication and Argon2 password hashing when authentication is
  implemented

### Database

- MongoDB Atlas for persistent application data

### Testing

- Pytest for backend tests
- Vitest and React Testing Library for frontend tests

### Development Workflow

- GitHub Actions
- Test-Driven Development
- GitHub pull requests and branch-based integration

## Architecture

The backend uses a hybrid modular monolith with these modules:

- authentication
- users
- admins
- events
- bookings

The primary MongoDB collections are `users`, `admins`, `events`, and `bookings`.
Customers and administrators use separate authentication flows. Admin
registration requires approval, and admin roles are `super_admin` and
`event_admin`.

## Database Collections

- users
- admins
- events
- bookings

## Project Structure

- `backend/`: FastAPI application and backend tests
- `frontend/`: React application
- `docs/`: Project documentation
- `.github/workflows/`: CI and disabled deployment templates
- `prompts/`: Complete AI conversation histories used during the assessment

## Backend Setup

From the repository root:

```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

The health endpoint is available at `GET http://127.0.0.1:8000/health`.

## Frontend Setup

From the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

The Vite development server uses the default local address shown by Vite.

## Environment Configuration

Copy `.env.example` to `.env` for local configuration. Never commit `.env`,
credentials, MongoDB connection strings, JWT secrets, API tokens, or generated
dependencies/build output. Frontend variables must not contain backend secrets.

## Testing Commands

Backend:

```powershell
cd backend
python -m ruff check app tests
python -m pytest -v
```

Frontend:

```powershell
cd frontend
npm run lint
npm run test
npm run test:watch
npm run build
```

Use `npm ci` after cloning or when `package-lock.json` changes.

## GitHub Actions

- `ci-backend.yml` runs Ruff and Pytest for backend changes.
- `ci-frontend.yml` runs ESLint, Vitest, and a production build for frontend
  changes.
- Both workflows run for pull requests targeting `develop` or `main`, direct
  pushes to `develop`, and manual dispatches. They use concurrency cancellation.

## Deployment Status

`cd-deploy.yml` defines disabled staging and production deployment stages for
the `staging` and `production` GitHub Environments. The repository variables
`ENABLE_STAGING_DEPLOY` and `ENABLE_PRODUCTION_DEPLOY` must remain false until
the hosting providers, deployment commands, and provider-specific secrets have
been selected. No deployment has been performed by this repository setup.

See [Git workflow documentation](docs/git-workflow.md) for branch and pull
request conventions.


## My AI Usage

This section will document the AI tools used during the development, how they were used, and my reflection on their impact on the development workflow.

The complete, unedited AI conversation histories will be maintained in the prompts/ directory.

