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

- **Signup:** `user` is stored in PostgreSQL and
  `signUpVerificationToken` is stored in Redis. User creation and rollback use
  the PostgreSQL `TransactionRunner`, while token creation remains outside the
  transaction. If Redis token creation fails, signup rolls back the PostgreSQL
  user with a compensating transaction.
- **Password reset:** password, recovery-token, and session changes span
  PostgreSQL and Redis. They are not cross-store atomic and do not have a
  compensating transaction.
- **Billing webhook:** organization, membership, module, and processed-event
  updates span multiple PostgreSQL repositories and can use same-store
  transactions in the future, but currently do not.
- **Role repository:** some role and role-permission operations use the same
  Prisma client and already implement provider-local atomicity internally.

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
