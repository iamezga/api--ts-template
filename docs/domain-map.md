# Domain Map

> Concise reference of all business domains: registered repositories, use cases, HTTP routes, and inter-use-case orchestration.
>
> **Route prefixes:** all routes under `/api/v1/`.
> **Legend:** 🌐 public route · 🔒 private route (JWT) · 🔒✅ private + permissionMiddleware · ⚙️ worker-only (no HTTP route) · 🚫 no route yet · 🛡️ calls `assertTenantScope` (TENANT-scoped users cannot operate on a different org's resources)

---

## Auth

**Repositories:** `session` · `signUpVerificationToken` · `passwordRecoveryToken`

| Use Case                                        | Route                                     | Repos accessed                                  | Dispatches (worker)                             |
| ----------------------------------------------- | ----------------------------------------- | ----------------------------------------------- | ----------------------------------------------- |
| `AuthLoginUseCase`                              | 🌐 `POST /auth/login`                     | `user`, `session`                               | —                                               |
| `AuthSignupUseCase`                             | 🌐 `POST /auth/signup`                    | `user`, `signUpVerificationToken`               | `UserSendWelcomeEmailUseCase`                   |
| `AuthVerifyEmailUseCase`                        | 🌐 `POST /auth/verify-email`              | `signUpVerificationToken`                       | —                                               |
| `AuthPasswordRecoveryRequestUseCase`            | 🌐 `POST /auth/password-recovery/request` | `user`, `organization`, `passwordRecoveryToken` | `AuthSendPasswordResetEmailUseCase`             |
| `AuthPasswordRecoveryVerifyUseCase`             | 🌐 `POST /auth/password-recovery/verify`  | `passwordRecoveryToken`, `user`                 | —                                               |
| `AuthPasswordResetUseCase`                      | 🌐 `POST /auth/password-recovery/reset`   | `passwordRecoveryToken`, `user`, `session`      | `AuthSendPasswordResetConfirmationEmailUseCase` |
| `AuthLogoutUseCase`                             | 🔒 `POST /auth/logout`                    | `session`                                       | —                                               |
| `AuthSendPasswordResetEmailUseCase`             | ⚙️ queue: `emails`                        | —                                               | `emailService.send()`                           |
| `AuthSendPasswordResetConfirmationEmailUseCase` | ⚙️ queue: `emails`                        | —                                               | `emailService.send()`                           |

---

## User

**Repository:** `user` (`static name = 'user'`, provider: `postgres`)

| Use Case                      | Route                                    | Repos accessed | Dispatches (worker)           |
| ----------------------------- | ---------------------------------------- | -------------- | ----------------------------- |
| `UserCreateUseCase`           | 🔒✅ `POST /user/` · perm: `user.create` | `user`         | `UserSendWelcomeEmailUseCase` |
| `UserSendWelcomeEmailUseCase` | ⚙️ queue: `emails`                       | —              | `emailService.send()`         |

---

## Membership

**Repository:** `membership` (`static name = 'membership'`, provider: `postgres`)

| Use Case                  | Route                                                         | Repos accessed          | Dispatches (worker) |
| ------------------------- | ------------------------------------------------------------- | ----------------------- | ------------------- |
| `MembershipSelectUseCase` | 🔒✅ `GET /membership/select/:id` · perm: `membership.select` | `membership`, `session` | —                   |
| `MembershipCreateUseCase` | 🚫🛡️ no route · perm: `membership.create`                     | `user`, `role`          | —                   |

---

## Organization

**Repository:** `organization` (`static name = 'organization'`, provider: `postgres`)

| Use Case                    | Route                                                    | Repos accessed | Dispatches (worker) |
| --------------------------- | -------------------------------------------------------- | -------------- | ------------------- |
| `OrganizationCreateUseCase` | 🔒✅ `POST /organization/` · perm: `organization.create` | `organization` | —                   |

---

## Role

**Repository:** `role` (`static name = 'role'`, provider: `postgres`)

| Use Case            | Route                               | Repos accessed         | Dispatches (worker) |
| ------------------- | ----------------------------------- | ---------------------- | ------------------- |
| `RoleCreateUseCase` | 🚫🛡️ no route · perm: `role.create` | `organization`, `role` | —                   |

---

## Permission

**Repository:** `permission` (`static name = 'permission'`, provider: `postgres`)

No use cases. Repository consumed directly by other domains (e.g. `auth`, `membership`).

---

## Session

**Repository:** `session` (`static name = 'session'`, provider: `redis`)

No standalone use cases. Consumed directly by `Auth` use cases.

---

## Audit

**Repositories:** `MongoAuditRepository` · `PostgresAuditRepository`
Only the one matching `AUDIT_PROVIDER` env var is activated. Both register as `static name = 'audit'`.
`AuditService` (singleton in `dependencyContainer`) wraps the active repo; every use case execution and security event records to it automatically via `useCaseMiddleware` / `errorMiddleware`.

| Use Case           | Route                              | Repos accessed |
| ------------------ | ---------------------------------- | -------------- |
| `AuditGetUseCase`  | 🚫 no route · perm: `audit.get`    | `audit`        |
| `AuditListUseCase` | 🚫🛡️ no route · perm: `audit.list` | `audit`        |
