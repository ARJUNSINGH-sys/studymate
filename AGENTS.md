# Project Context
Personal AI-powered Learning Management System (LMS). 
Stack: Next.js (Frontend), Python FastAPI (Backend), SQLite/PostgreSQL via Prisma.

# Constraints (CRITICAL)
- SCOPE: This is a personal tool, NOT a commercial SaaS. Do not over-engineer.
- AUTHENTICATION: Skip all login screens, OAuth, and JWTs. Hardcode a single `userId` ("local_admin") for all database and API operations.
- DEPLOYMENT: Do not write Dockerfiles, GitHub Actions, or Kubernetes configs. This will run purely on `localhost`.
- STYLING: Use standard Tailwind CSS utility classes. Do not waste time making it "pixel perfect"; focus solely on functional UI and data flow.
- ERRORS: Log errors to the console. Do not set up Datadog, Sentry, or commercial monitoring.

# Guidelines
- Favor standard, well-documented libraries over complex custom logic.
- Always output Artifacts (implementation plans or screenshots) for me to review before making massive architectural changes.
