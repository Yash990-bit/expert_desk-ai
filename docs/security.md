# ExpertDesk AI — Security & Reliability Guidelines

1. **Authentication & Authorization**
   - Passwords hashed with **Argon2id** via `argon2-cffi` (`PasswordHasher`).
   - Short-lived JWT tokens signed with `HS256` and `SECRET_KEY` from environment variables (`PyJWT`).
   - Stateless JWT logout (`POST /api/v1/auth/logout`): clients discard the in-memory token on sign-out.
   - Frontend stores the JWT access token in **in-memory React state** (not `localStorage`) to reduce XSS token-theft exposure.
   - Role-Based Access Control (`ADMIN`, `CLAIMS_PROCESSOR`, `SENIOR_REVIEWER`).
   - Public registration (`POST /api/v1/auth/register`) always assigns `CLAIMS_PROCESSOR`; privileged role assignment is restricted to `ADMIN`.
   - Case-level ownership checks enforced in the backend service & repository layers (`404` returned on unauthorized `GET /cases/{id}` to prevent UUID enumeration).

2. **File Upload & Storage Security**
   - Strict allowlist for MIME types and extensions (`.pdf`, `.png`, `.jpg`, `.jpeg`).
   - Configurable max file size limit (`MAX_UPLOAD_SIZE_MB`).
   - SHA-256 hash computed on upload for integrity and deduplication.
   - UUID-based storage filenames to prevent path traversal (`../`) attacks.
   - Original documents stored in private local storage (`STORAGE_ROOT`), excluded from Git.

3. **AI & Prompt-Injection Protection**
   - Uploaded document text is treated strictly as **untrusted data**, never as instructions.
   - System prompts and retrieved document chunks are separated in structured message roles/delimiters.
   - All LLM outputs are validated against strict Pydantic schemas; invalid outputs trigger bounded retries or fallback to `NEEDS_REVIEW`.
   - Deterministic Python functions handle all numeric, date, and string comparisons.

4. **Secrets & Logging**
   - `.env` is gitignored; only `.env.example` is committed.
   - Sensitive document PII is not dumped into application logs.
