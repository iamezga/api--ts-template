# Domain Map

> Concise reference of all business domains: registered repositories, use cases, HTTP routes, and inter-use-case orchestration.
>
> **Route prefixes:** all routes under `/api/v1/`. Private routes live under `/api/v1/private/` (JWT required); public routes have no `/private` segment.
> **Legend:** 🌐 public route · 🔒 private route (JWT) · 🔒✅ private + permissionMiddleware · ⚙️ worker-only (no HTTP route) · 🛡️ calls `assertTenantScope` (TENANT-scoped users cannot operate on a different org's resources)

---

## Module taxonomy and repository boundaries

Every module manifest declares `kind: 'domain' | 'infrastructure'` and
`consumes`, a module-level list of repository keys owned by other modules.
Own-module repositories are allowed automatically. Use-case factories and
worker job scripts receive a scoped repository manager: undeclared
cross-module access throws an internal `AppError` at runtime, while startup
validation rejects unknown, duplicate, or self-owned consumed repository keys.
Provider bindings remain orthogonal to these boundaries.

| Module         | Kind             | Owns                                                              | Cross-module consumes                                   |
| -------------- | ---------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| `audit`        | `domain`         | `audit`                                                           | —                                                       |
| `auth`         | `domain`         | `signUpVerificationToken`, `passwordRecoveryToken`, `inviteToken` | `user`, `organization`, `membership`, `session`, `saga` |
| `billing`      | `domain`         | `billing`                                                         | `membership`, `module`, `organization`                  |
| `membership`   | `domain`         | `membership`                                                      | `module`, `organization`, `role`, `session`, `user`     |
| `module`       | `domain`         | `module`                                                          | —                                                       |
| `organization` | `domain`         | `organization`                                                    | —                                                       |
| `permission`   | `domain`         | `permission`                                                      | —                                                       |
| `role`         | `domain`         | `role`                                                            | `organization`                                          |
| `saga`         | `infrastructure` | `saga`                                                            | —                                                       |
| `session`      | `infrastructure` | `session`                                                         | —                                                       |
| `task`         | `domain`         | `task`                                                            | —                                                       |
| `user`         | `domain`         | `user`                                                            | `inviteToken`, `saga`, `signUpVerificationToken`        |

The module-level declarations are intentionally coarse: all use cases in a
module may consume its allowed repository keys. Add a new cross-module
repository access to the manifest's `consumes` list rather than weakening the
runtime guard. Job scripts declare platform-wide repository access in
`applicationManifest.platform.repositoryAccess`; no parallel per-script
repository registry should be added.

`kind` describes module taxonomy, not HTTP or agent exposure. A domain module
can be internal-only, and an infrastructure module may expose agent tools
later. Exposure remains governed by use-case permissions and
`permissionMiddleware`, not by `kind`.

`kind` is intentionally single-valued per module: no module today mixes
user-facing use cases with system-only ones (system work lives in
`saga`/`session` or job scripts). **Revisit trigger:** if a domain module ever
gains use cases that must never be HTTP- or worker-exposed, reevaluate
per-descriptor exposure flags instead of overloading `kind`.

Enforcement covers use-case and job-script instantiation only. Repositories
receive the unscoped container at creation, so repository-internal
`repositoryManager.get()` calls bypass module boundaries by design — treat
them as trusted infrastructure, not as a loophole to copy. Known accepted
coupling of this kind: `RoleRepository` resolves `permission` keys through the
repository manager (`src/modules/role/repository/RoleRepository.ts`).

---

## Auth

**Repositories:** `user` · `session` · `signUpVerificationToken` · `passwordRecoveryToken` · `inviteToken` · `saga`

| Use Case                                        | Route                                                                       | Repos accessed                                     | Dispatches (worker)                             |
| ----------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| `AuthLoginUseCase`                              | 🌐 `POST /auth/login`                                                       | `user`, `session`                                  | —                                               |
| `AuthSignupUseCase`                             | 🌐 `POST /auth/signup`                                                      | `user`, `signUpVerificationToken`, `saga`          | `UserSendWelcomeEmailUseCase`                   |
| `AuthVerifyEmailUseCase`                        | 🌐 `POST /auth/verify-email`                                                | `signUpVerificationToken`, `user`                  | —                                               |
| `AuthPasswordRecoveryRequestUseCase`            | 🌐 `POST /auth/password-recovery/request`                                   | `user`, `organization`, `passwordRecoveryToken`    | `AuthSendPasswordResetEmailUseCase`             |
| `AuthPasswordRecoveryVerifyUseCase`             | 🌐 `POST /auth/password-recovery/verify`                                    | `passwordRecoveryToken`, `user`                    | —                                               |
| `AuthPasswordResetUseCase`                      | 🌐 `POST /auth/password-recovery/reset`                                     | `passwordRecoveryToken`, `user`, `session`, `saga` | `AuthSendPasswordResetConfirmationEmailUseCase` |
| `AuthAcceptInviteUseCase`                       | 🌐 `POST /auth/accept-invite`                                               | `inviteToken`, `user`, `saga`                      | `UserSendWelcomeEmailUseCase`                   |
| `AuthMeUseCase`                                 | 🔒 `GET /private/auth/me`                                                   | — (uses `job.getUser()`)                           | —                                               |
| `AuthLogoutUseCase`                             | 🔒 `POST /private/auth/logout`                                              | `session`                                          | —                                               |
| `AuthRefreshUseCase`                            | 🌐 `POST /auth/refresh` (httpOnly refresh cookie → new access JWT)          | `session`                                          | —                                               |
| `AuthPasswordChangeUseCase`                     | 🔒 `POST /private/auth/password/change` (self-service, no RBAC perm)        | `user`, `session`                                  | —                                               |
| `AuthSessionListUseCase`                        | 🔒 `GET /private/auth/sessions` (self-service, no RBAC perm)                | `session`                                          | —                                               |
| `AuthSessionRevokeUseCase`                      | 🔒 `POST /private/auth/sessions/revoke` (self-service, no RBAC perm)        | `session`                                          | —                                               |
| `AuthSessionRevokeOthersUseCase`                | 🔒 `POST /private/auth/sessions/revoke-others` (self-service, no RBAC perm) | `session`                                          | —                                               |
| `AuthSendPasswordResetEmailUseCase`             | ⚙️ queue: `emails`                                                          | —                                                  | `emailService.send()`                           |
| `AuthSendPasswordResetConfirmationEmailUseCase` | ⚙️ queue: `emails`                                                          | —                                                  | `emailService.send()`                           |

---

## User

**Repository:** `user` (manifest binding, provider: `postgres`)

| Use Case                      | Route                                                             | Repos accessed                | Dispatches (worker)           |
| ----------------------------- | ----------------------------------------------------------------- | ----------------------------- | ----------------------------- |
| `UserCreateUseCase`           | 🔒✅ `POST /private/user/` · perm: `user.create`                  | `user`                        | `UserSendWelcomeEmailUseCase` |
| `UserInviteUseCase`           | 🔒✅ `POST /private/user/invite` · perm: `user.invite`            | `user`, `inviteToken`, `saga` | `UserSendInviteEmailUseCase`  |
| `UserInviteResendUseCase`     | 🔒✅ `POST /private/user/:id/invite/resend` · perm: `user.invite` | `user`, `inviteToken`         | `UserSendInviteEmailUseCase`  |
| `UserInviteRevokeUseCase`     | 🔒✅ `POST /private/user/:id/invite/revoke` · perm: `user.invite` | `user`, `inviteToken`         | —                             |
| `UserListUseCase`             | 🔒✅ `GET /private/user/` · perm: `user.list`                     | `user` 🛡️                     | —                             |
| `UserGetUseCase`              | 🔒✅ `GET /private/user/:id` · perm: `user.get`                   | `user` 🛡️                     | —                             |
| `UserUpdateUseCase`           | 🔒✅ `PATCH /private/user/:id` · perm: `user.update`              | `user` 🛡️                     | —                             |
| `UserDeleteUseCase`           | 🔒✅ `DELETE /private/user/:id` · perm: `user.delete`             | `user` 🛡️                     | —                             |
| `UserSendInviteEmailUseCase`  | ⚙️ queue: `emails`                                                | —                             | `emailService.send()`         |
| `UserSendWelcomeEmailUseCase` | ⚙️ queue: `emails`                                                | —                             | `emailService.send()`         |

---

## Membership

**Repository:** `membership` (manifest binding, provider: `postgres`)

| Use Case                            | Route                                                                              | Repos accessed                                  | Dispatches (worker) |
| ----------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------- |
| `MembershipCreateUseCase`           | 🔒✅ `POST /private/membership/` · perm: `membership.create`                       | `user`, `role`, `membership`, `organization` 🛡️ | —                   |
| `MembershipListUseCase`             | 🔒✅ `GET /private/membership/` · perm: `membership.list`                          | `membership` 🛡️                                 | —                   |
| `MembershipGetUseCase`              | 🔒✅ `GET /private/membership/:id` · perm: `membership.get`                        | `membership` 🛡️                                 | —                   |
| `MembershipSelectUseCase`           | 🔒✅ `GET /private/membership/select/:id` · perm: `membership.select`              | `membership`, `session`                         | —                   |
| `MembershipModuleActivateUseCase`   | 🔒✅ `POST /private/membership/:id/module` · perm: `membership.update`             | `membership`, `module` 🛡️                       | —                   |
| `MembershipModuleDeactivateUseCase` | 🔒✅ `DELETE /private/membership/:id/module/:moduleId` · perm: `membership.update` | `membership` 🛡️                                 | —                   |

All membership routes are behind `moduleGuard('memberships')`.

---

## Module

**Repository:** `module` (manifest binding, provider: `postgres`)

The module catalog is global; both routes are behind `moduleGuard('core')`.

| Use Case            | Route                                               | Repos accessed | Dispatches (worker) |
| ------------------- | --------------------------------------------------- | -------------- | ------------------- |
| `ModuleListUseCase` | 🔒✅ `GET /private/module/` · perm: `module.list`   | `module`       | —                   |
| `ModuleGetUseCase`  | 🔒✅ `GET /private/module/:id` · perm: `module.get` | `module`       | —                   |

---

## Organization

**Repository:** `organization` (manifest binding, provider: `postgres`)

| Use Case                    | Route                                                                | Repos accessed    | Dispatches (worker) |
| --------------------------- | -------------------------------------------------------------------- | ----------------- | ------------------- |
| `OrganizationCreateUseCase` | 🔒✅ `POST /private/organization/` · perm: `organization.create`     | `organization`    | —                   |
| `OrganizationListUseCase`   | 🔒✅ `GET /private/organization/` · perm: `organization.list`        | `organization` 🛡️ | —                   |
| `OrganizationGetUseCase`    | 🔒✅ `GET /private/organization/:id` · perm: `organization.get`      | `organization` 🛡️ | —                   |
| `OrganizationUpdateUseCase` | 🔒✅ `PATCH /private/organization/:id` · perm: `organization.update` | `organization` 🛡️ | —                   |

---

## Role

**Repository:** `role` (manifest binding, provider: `postgres`)

| Use Case            | Route                                                | Repos accessed            | Dispatches (worker) |
| ------------------- | ---------------------------------------------------- | ------------------------- | ------------------- |
| `RoleCreateUseCase` | 🔒✅ `POST /private/role/` · perm: `role.create`     | `organization`, `role` 🛡️ | —                   |
| `RoleListUseCase`   | 🔒✅ `GET /private/role/` · perm: `role.list`        | `role` 🛡️                 | —                   |
| `RoleGetUseCase`    | 🔒✅ `GET /private/role/:id` · perm: `role.get`      | `role` 🛡️                 | —                   |
| `RoleUpdateUseCase` | 🔒✅ `PATCH /private/role/:id` · perm: `role.update` | `role` 🛡️                 | —                   |

---

## Permission

**Repository:** `permission` (manifest binding, provider: `postgres`)

The permission catalog is global; write access should be granted only to trusted platform administrators.
Permissions are cached in session context, so catalog changes are reflected in existing sessions only after their context is refreshed (for example, by selecting a membership again).

| Use Case                  | Route                                                             | Repos accessed |
| ------------------------- | ----------------------------------------------------------------- | -------------- |
| `PermissionListUseCase`   | 🔒✅ `GET /private/permission/` · perm: `permission.list`         | `permission`   |
| `PermissionCreateUseCase` | 🔒✅ `POST /private/permission/` · perm: `permission.create`      | `permission`   |
| `PermissionGetUseCase`    | 🔒✅ `GET /private/permission/:id` · perm: `permission.get`       | `permission`   |
| `PermissionUpdateUseCase` | 🔒✅ `PATCH /private/permission/:id` · perm: `permission.update`  | `permission`   |
| `PermissionDeleteUseCase` | 🔒✅ `DELETE /private/permission/:id` · perm: `permission.delete` | `permission`   |

---

## Session

**Repository:** `session` (manifest binding, provider: `redis`)

No standalone use cases. Consumed directly by `Auth` and `Membership` use cases.

---

## Saga

**Repository:** `saga` (manifest binding, provider: `postgres`)

No HTTP routes or standalone use cases. Consumed directly by saga-producing
use cases (`AuthSignupUseCase`, `AuthPasswordResetUseCase`, `UserInviteUseCase`,
`AuthAcceptInviteUseCase`) and the worker-only
`SagaReconcileJob` on the `maintenance` queue. The reconciler resumes
forward-recovery steps and user-related compensations, and dead-letters exhausted
instances through the existing audit service.

---

## Billing

**Repository:** `billing` (manifest binding, provider: `postgres`)

| Use Case                 | Route                                                            | Repos accessed                                    |
| ------------------------ | ---------------------------------------------------------------- | ------------------------------------------------- |
| `BillingPlanListUseCase` | 🌐 `GET /billing/plans`                                          | `billing`                                         |
| `BillingWebhookUseCase`  | 🌐 `POST /billing/webhook`                                       | `billing`, `organization`, `module`, `membership` |
| `BillingCheckoutUseCase` | 🔒✅ `POST /private/billing/checkout` · perm: `billing.checkout` | `billing`, `organization` 🛡️                      |
| `BillingPortalUseCase`   | 🔒✅ `GET /private/billing/portal` · perm: `billing.portal`      | `organization` 🛡️                                 |

The plan catalog is stored in Prisma and Stripe prices are mapped through `Plan.stripePriceId`. Webhooks are signature-verified, idempotent, and synchronize `Organization.planType` plus membership modules. `planEnforcement(requiredPlan)` compares data-driven plan ranks and composes with `moduleGuard`.

---

## Audit

**Repositories:** `MongoAuditRepository` · `PostgresAuditRepository`
The `audit` manifest declares both bindings with `select` predicates on `audit.provider`; exactly one is eligible per config (see `docs/adding-infrastructure.md`).
`AuditService` (singleton in `dependencyContainer`) wraps the active repo; every use case execution and security event records to it automatically via `useCaseMiddleware` / `errorMiddleware`.

| Use Case           | Route                                             | Repos accessed |
| ------------------ | ------------------------------------------------- | -------------- |
| `AuditListUseCase` | 🔒✅ `GET /private/audit/` · perm: `audit.list`   | `audit` 🛡️     |
| `AuditGetUseCase`  | 🔒✅ `GET /private/audit/:id` · perm: `audit.get` | `audit` 🛡️     |

---

## Task

**Repository:** `task` (manifest binding, provider: `postgres`)

| Use Case            | Route                                                 | Repos accessed | Module guard |
| ------------------- | ----------------------------------------------------- | -------------- | ------------ |
| `TaskCreateUseCase` | 🔒✅ `POST /private/task/` · perm: `task.create`      | `task` 🛡️      | `tasks`      |
| `TaskListUseCase`   | 🔒✅ `GET /private/task/` · perm: `task.list`         | `task` 🛡️      | `tasks`      |
| `TaskGetUseCase`    | 🔒✅ `GET /private/task/:id` · perm: `task.get`       | `task` 🛡️      | `tasks`      |
| `TaskUpdateUseCase` | 🔒✅ `PATCH /private/task/:id` · perm: `task.update`  | `task` 🛡️      | `tasks`      |
| `TaskDeleteUseCase` | 🔒✅ `DELETE /private/task/:id` · perm: `task.delete` | `task` 🛡️      | `tasks`      |

The task module is the template's **reference module** — a canonical
tenant-scoped CRUD example, not a product feature. It exists to demonstrate
the full module lifecycle (entity → repository → use cases → manifest → routes
→ OpenAPI → seeds) for real implementations to copy or delete. It derives
`organizationId` from the active membership, enforces it through the repository
layer, uses shared pagination, and composes `moduleGuard('tasks')` with
`permissionMiddleware`.
