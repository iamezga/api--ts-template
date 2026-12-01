---
name: new-use-case
description: 'Create a new complete Use Case (HTTP or internal/worker) following the Clean Architecture of the project.'
argument-hint: '[domain] [action] [HTTP private/public | worker] - description'
disable-model-invocation: true
---

Create a new Use Case for the requested domain and action: **${input:description:Ex. Membership domain, Subscribe action (private HTTP POST) to sign up for a membership}**

Before writing code, read `docs/domain-map.md` (if it exists) to check which repositories and other use cases already exist and can be reused.

## Mandatory steps to execute

1. **Identify the type of trigger (Trigger):**
   - **Private HTTP Use Case:** Requires `static readonly permission = '{domain}.{action}'`, the `static getPermissionValidationData()` method, and connecting to the router with `permissionMiddleware`.
   - **Public HTTP use case:** You should NOT declare `static permission` or `getPermissionValidationData()`, and on the router you should NOT have `permissionMiddleware`.
   - **Internal / Worker use case:** Invoked via `jobService.dispatchUseCase(...)` or from another use case. It does not have an HTTP path or `permission`.

2. **Create the structure in `src/modules/{domain}/useCases/{action}/`:**
   - `{Domain}{Action}JobInterface.ts`: Extends `JobInterface` by strictly typing `data` (and `user` if private).
   - `{domain}{Action}UseCaseRules.ts`: Exports the rules from `fastest-validator`.
   - `{Domain}{Action}UseCase.ts`: Extends `UseCase<{Domain}{Action}JobInterface>`. Orchestrate repositories via `this.container.repositoryManager.get(...)` and dispatch background jobs if applicable. **If the use case operates on a resource owned by an organization (i.e., it receives an `organizationId` that scopes a write or mutation), call `assertTenantScope(job, organizationId)` from `@/lib/assertTenantScope` as the first statement in `run()`, before any repository access.** For read use cases with an optional `organizationId` filter, derive the effective value from `job.getUser().membership?.organization.id` for TENANT users (see `AuditListUseCase` as the reference implementation).
   - `index.ts`: Export the three previous pieces.

3. **Register exports:**
   - Add a stable ID to `STABLE_USE_CASE_IDS`.
   - Register the handler, rules and optional permission metadata with `defineUseCaseDescriptor()` in `src/modules/{domain}/{domain}.manifest.ts`.
   - Add the domain manifest to `src/modules/applicationManifest.ts`.
   - Register new repositories only through explicit `{ key, provider, create }` bindings in the domain manifest.
   - If it is an HTTP endpoint, add the route to the corresponding routes file, respecting the order of the project's middlewares.

4.**Update documentation and verify:**

- Add the new use case, its trigger, its effects and whether it carries 🛡️ (`assertTenantScope`) in `docs/domain-map.md`.
- Run `npm run typecheck` and `npm run build` to check types.
- When finished, instruct the user to call `@tester` to generate the unit tests.
