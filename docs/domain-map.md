# Domain Map

> Concise reference of all business domains: registered repositories, use cases, HTTP routes, and inter-use-case orchestration.
>
> **Route prefixes:** all routes under `/api/v1/`.
> **Legend:** 🌐 public route · 🔒 private route (JWT) · 🔒✅ private + permissionMiddleware · ⚙️ worker-only (no HTTP route) · 🛡️ calls `assertTenantScope` (TENANT-scoped users cannot operate on a different org's resources)

---

## Auth

**Repositories:** `user` · `session` · `signUpVerificationToken` · `passwordRecoveryToken`

| Use Case                                        | Route                                     | Repos accessed                                  | Dispatches (worker)                             |
| ----------------------------------------------- | ----------------------------------------- | ----------------------------------------------- | ----------------------------------------------- |
| `AuthLoginUseCase`                              | 🌐 `POST /auth/login`                     | `user`, `session`                               | —                                               |
| `AuthSignupUseCase`                             | 🌐 `POST /auth/signup`                    | `user`, `signUpVerificationToken`               | `UserSendWelcomeEmailUseCase`                   |
| `AuthVerifyEmailUseCase`                        | 🌐 `POST /auth/verify-email`              | `signUpVerificationToken`, `user`               | —                                               |
| `AuthPasswordRecoveryRequestUseCase`            | 🌐 `POST /auth/password-recovery/request` | `user`, `organization`, `passwordRecoveryToken` | `AuthSendPasswordResetEmailUseCase`             |
| `AuthPasswordRecoveryVerifyUseCase`             | 🌐 `POST /auth/password-recovery/verify`  | `passwordRecoveryToken`, `user`                 | —                                               |
| `AuthPasswordResetUseCase`                      | 🌐 `POST /auth/password-recovery/reset`   | `passwordRecoveryToken`, `user`, `session`      | `AuthSendPasswordResetConfirmationEmailUseCase` |
| `AuthMeUseCase`                                 | 🔒 `GET /auth/me`                         | — (uses `job.getUser()`)                        | —                                               |
| `AuthLogoutUseCase`                             | 🔒 `POST /auth/logout`                    | `session`                                       | —                                               |
| `AuthSendPasswordResetEmailUseCase`             | ⚙️ queue: `emails`                        | —                                               | `emailService.send()`                           |
| `AuthSendPasswordResetConfirmationEmailUseCase` | ⚙️ queue: `emails`                        | —                                               | `emailService.send()`                           |

---

## User

**Repository:** `user` (manifest binding, provider: `postgres`)

| Use Case                      | Route                                         | Repos accessed | Dispatches (worker)           |
| ----------------------------- | --------------------------------------------- | -------------- | ----------------------------- |
| `UserCreateUseCase`           | 🔒✅ `POST /user/` · perm: `user.create`      | `user`         | `UserSendWelcomeEmailUseCase` |
| `UserListUseCase`             | 🔒✅ `GET /user/` · perm: `user.list`         | `user` 🛡️      | —                             |
| `UserGetUseCase`              | 🔒✅ `GET /user/:id` · perm: `user.get`       | `user` 🛡️      | —                             |
| `UserUpdateUseCase`           | 🔒✅ `PATCH /user/:id` · perm: `user.update`  | `user` 🛡️      | —                             |
| `UserDeleteUseCase`           | 🔒✅ `DELETE /user/:id` · perm: `user.delete` | `user` 🛡️      | —                             |
| `UserSendWelcomeEmailUseCase` | ⚙️ queue: `emails`                            | —              | `emailService.send()`         |

---

## Membership

**Repository:** `membership` (manifest binding, provider: `postgres`)

| Use Case                  | Route                                                         | Repos accessed                                  | Dispatches (worker) |
| ------------------------- | ------------------------------------------------------------- | ----------------------------------------------- | ------------------- |
| `MembershipCreateUseCase` | 🔒✅ `POST /membership/` · perm: `membership.create`          | `user`, `role`, `membership`, `organization` 🛡️ | —                   |
| `MembershipListUseCase`   | 🔒✅ `GET /membership/` · perm: `membership.list`             | `membership` 🛡️                                 | —                   |
| `MembershipGetUseCase`    | 🔒✅ `GET /membership/:id` · perm: `membership.get`           | `membership` 🛡️                                 | —                   |
| `MembershipSelectUseCase` | 🔒✅ `GET /membership/select/:id` · perm: `membership.select` | `membership`, `session`                         | —                   |

---

## Organization

**Repository:** `organization` (manifest binding, provider: `postgres`)

| Use Case                    | Route                                                        | Repos accessed    | Dispatches (worker) |
| --------------------------- | ------------------------------------------------------------ | ----------------- | ------------------- |
| `OrganizationCreateUseCase` | 🔒✅ `POST /organization/` · perm: `organization.create`     | `organization`    | —                   |
| `OrganizationListUseCase`   | 🔒✅ `GET /organization/` · perm: `organization.list`        | `organization` 🛡️ | —                   |
| `OrganizationGetUseCase`    | 🔒✅ `GET /organization/:id` · perm: `organization.get`      | `organization` 🛡️ | —                   |
| `OrganizationUpdateUseCase` | 🔒✅ `PATCH /organization/:id` · perm: `organization.update` | `organization` 🛡️ | —                   |

---

## Role

**Repository:** `role` (manifest binding, provider: `postgres`)

| Use Case            | Route                                        | Repos accessed            | Dispatches (worker) |
| ------------------- | -------------------------------------------- | ------------------------- | ------------------- |
| `RoleCreateUseCase` | 🔒✅ `POST /role/` · perm: `role.create`     | `organization`, `role` 🛡️ | —                   |
| `RoleListUseCase`   | 🔒✅ `GET /role/` · perm: `role.list`        | `role` 🛡️                 | —                   |
| `RoleGetUseCase`    | 🔒✅ `GET /role/:id` · perm: `role.get`      | `role` 🛡️                 | —                   |
| `RoleUpdateUseCase` | 🔒✅ `PATCH /role/:id` · perm: `role.update` | `role` 🛡️                 | —                   |

---

## Permission

**Repository:** `permission` (manifest binding, provider: `postgres`)

The permission catalog is global; write access should be granted only to trusted platform administrators.
Permissions are cached in session context, so catalog changes are reflected in existing sessions only after their context is refreshed (for example, by selecting a membership again).

| Use Case                  | Route                                                     | Repos accessed |
| ------------------------- | --------------------------------------------------------- | -------------- |
| `PermissionListUseCase`   | 🔒✅ `GET /permission/` · perm: `permission.list`         | `permission`   |
| `PermissionCreateUseCase` | 🔒✅ `POST /permission/` · perm: `permission.create`      | `permission`   |
| `PermissionGetUseCase`    | 🔒✅ `GET /permission/:id` · perm: `permission.get`       | `permission`   |
| `PermissionUpdateUseCase` | 🔒✅ `PATCH /permission/:id` · perm: `permission.update`  | `permission`   |
| `PermissionDeleteUseCase` | 🔒✅ `DELETE /permission/:id` · perm: `permission.delete` | `permission`   |

---

## Session

**Repository:** `session` (manifest binding, provider: `redis`)

No standalone use cases. Consumed directly by `Auth` and `Membership` use cases.

---

## Billing

**Repository:** `billing` (manifest binding, provider: `postgres`)

| Use Case                 | Route                                      | Repos accessed |
| ------------------------ | ------------------------------------------ | -------------- |
| `BillingPlanListUseCase` | 🌐 `GET /billing/plans`                    | `billing`      |
| `BillingWebhookUseCase`  | 🌐 `POST /billing/webhook`                 | `billing`, `organization`, `module`, `membership` |
| `BillingCheckoutUseCase` | 🔒✅ `POST /private/billing/checkout` · perm: `billing.checkout` | `billing`, `organization` 🛡️ |
| `BillingPortalUseCase`   | 🔒✅ `GET /private/billing/portal` · perm: `billing.portal` | `organization` 🛡️ |

The plan catalog is stored in Prisma and Stripe prices are mapped through `Plan.stripePriceId`. Webhooks are signature-verified, idempotent, and synchronize `Organization.planType` plus membership modules. `planEnforcement(requiredPlan)` compares data-driven plan ranks and composes with `moduleGuard`.

---

## Audit

**Repositories:** `MongoAuditRepository` · `PostgresAuditRepository`
Only the one matching `AUDIT_PROVIDER` env var is activated. Both use the explicit `audit` manifest binding.
`AuditService` (singleton in `dependencyContainer`) wraps the active repo; every use case execution and security event records to it automatically via `useCaseMiddleware` / `errorMiddleware`.

| Use Case           | Route                                     | Repos accessed |
| ------------------ | ----------------------------------------- | -------------- |
| `AuditListUseCase` | 🔒✅ `GET /audit/` · perm: `audit.list`   | `audit` 🛡️     |
| `AuditGetUseCase`  | 🔒✅ `GET /audit/:id` · perm: `audit.get` | `audit` 🛡️     |

---

## Task

**Repository:** `task` (manifest binding, provider: `postgres`)

| Use Case            | Route                                         | Repos accessed | Module guard |
| ------------------- | --------------------------------------------- | -------------- | ------------ |
| `TaskCreateUseCase` | 🔒✅ `POST /task/` · perm: `task.create`      | `task` 🛡️      | `tasks`      |
| `TaskListUseCase`   | 🔒✅ `GET /task/` · perm: `task.list`         | `task` 🛡️      | `tasks`      |
| `TaskUpdateUseCase` | 🔒✅ `PATCH /task/:id` · perm: `task.update`  | `task` 🛡️      | `tasks`      |
| `TaskDeleteUseCase` | 🔒✅ `DELETE /task/:id` · perm: `task.delete` | `task` 🛡️      | `tasks`      |

The task module is the canonical tenant-scoped CRUD example. It derives
`organizationId` from the active membership, enforces it through the repository
layer, uses shared pagination, and composes `moduleGuard('tasks')` with
`permissionMiddleware`.
