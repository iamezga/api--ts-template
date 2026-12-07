# Transaction Strategy

Repository providers are selected per store. This means repository implementations
are interchangeable only within compatible storage paradigms, and a repository
swap does not create a distributed transaction.

## Scope of atomicity

- Cross-store operations do **not** guarantee atomicity.
- Same-store multi-entity operations are atomic only when the selected provider
  implements and opts into a transaction mechanism.
- The current PostgreSQL implementation exposes `TransactionRunner` through the
  dependency container for opt-in use by PostgreSQL repositories.
- Redis and other providers are outside `TransactionRunner`; they must use
  provider-native atomic operations or compensating actions.

## Current flows

- **Signup:** user creation is committed atomically with a
  `auth.signup.v1` saga instance and its steps in PostgreSQL. Verification-token
  creation and welcome-email dispatch then run outside the transaction and are
  resumed or retried by `SagaReconcileJob`. A failed token step moves the saga
  to `compensating`; the reconciler hard-deletes the user in reverse order.
  Exhausted retries become `dead` and emit a critical audit event. If Redis token
  creation fails during the live request, the existing compensation behavior
  also remains the immediate fallback.
- **Password reset:** password update and an `auth.passwordReset.v1` saga
  instance are committed together in PostgreSQL. Recovery-token consumption,
  session revocation, and confirmation-email dispatch are post-commit Redis/
  queue steps resumed by the reconciler. These steps are forward-recovery only:
  there is no compensation that restores the previous password or compensates
  password reset. Post-commit cleanup failures are recorded durably and never
  fail the successful HTTP reset response.
- **Invite creation:** an invited user and a `user.invite.v1` saga instance
  commit atomically in PostgreSQL. The Redis invite token and invite-email
  dispatch run after the commit. Token creation failure enters compensation
  and can hard-delete the invited user; email-dispatch failure remains forward-
  recoverable. Reconciler retries remain deterministic and idempotent.
- **Invite acceptance:** password activation and a
  `user.invite.accept.v1` saga instance commit atomically in PostgreSQL.
  Redis token consumption and welcome-email dispatch run post-commit and are
  resumed by the reconciler. These steps are forward-recovery only; they never
  reverse or restore the activated password, and post-commit failures do not
  fail the successful HTTP activation response.
- **Resend and revoke:** resend rotates Redis tokens and dispatches a new
  invite email without a saga because PostgreSQL is not mutated. Revoke
  soft-deletes the invited user in PostgreSQL and removes all Redis tokens
  best-effort; it has no saga because the soft-delete is the single durable
  operation and orphaned tokens are harmless to accept-invite validation.
- **Billing webhook:** organization, membership, module, and processed-event
  updates span multiple PostgreSQL repositories and can use same-store
  transactions in the future, but currently do not. The webhook provider
  remains outside this saga implementation.
- **Role repository:** some role and role-permission operations use the same
  Prisma client and already implement provider-local atomicity internally.

## How sagas work

A saga instance is a PostgreSQL process record with a versioned `type`, a
`status`, flow-specific JSON context, and ordered `SagaStep` rows. Versioned
types such as `auth.signup.v1` keep persisted JSON and resume behavior
explicitly separated from future flow versions.

The reconciler is `SagaReconcileJob`, scheduled on the `maintenance` queue.
It scans stale instances after a grace period and dispatches by saga type:

- `pending` and `in-progress` instances resume unfinished forward steps.
- `compensating` signup instances run compensation in reverse step order;
  `compensating` password-reset or invite-accept instances are unexpected and
  dead-letter. Invite creation compensation hard-deletes the user.
- `compensated` and `completed` instances are terminal success states.
- `dead` instances have exhausted recovery attempts.

Every step stores status, attempts, last error, payload, and optional
compensation data. It must be safe to re-execute. Signup reuses an existing
verification token only when `verifyAndGetUserId(token)` confirms the same
user; password-reset cleanup uses idempotent Redis delete-all operations.

When the reconciler reaches the configured attempt limit, it marks the saga
`dead`, emits a high-severity log, and records `saga.dead_letter` for manual
review. Reconciliation is not alerting: applications must provide their own
monitoring channel for stale or dead sagas.

The reconciler has no guarantee of exactly-once execution. Queue dispatch
and external-store operations may repeat, so every step and compensation must
remain deterministic and idempotent.

## Adding same-store transactions

Repositories that support transactional operations may accept an optional
`TransactionContext` (an opaque handle from `src/types/services/TransactionRunner.ts`)
and unwrap it to their vendor-specific client internally. Use cases may access
`container.services.transactionRunner.withTransaction(...)` only for PostgreSQL
operations. Do not add a `TransactionRunner` call where it would imply
cross-store atomicity.

Implementing a full Unit of Work is rejected for this project. It would spread
provider-neutral orchestration across repositories without providing
cross-provider ACID guarantees and would not solve Redis/Postgres flows.
