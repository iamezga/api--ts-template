/**
 * Wiring integration tests
 *
 * Guards against silent discovery breaks caused by renaming a repository's
 * `static name` or a use case's export name without updating the wiring.
 */
import { useCases } from '@/modules'
import { repositories } from '@/modules/repositories'

// Repositories known to intentionally share the same `static name`
// (multiple provider implementations for the same logical repo)
const SHARED_NAMES = new Set(['audit'])

type RepositoryClass = {
	name: string
	provider: string
}

describe('Repository wiring (R-DISC-01)', () => {
	const repoClasses = Object.values(
		repositories
	) as unknown as RepositoryClass[]

	it('every repository class has a non-empty static name', () => {
		for (const cls of repoClasses) {
			expect(typeof cls.name, `missing static name on ${cls}`).toBe('string')
			expect(cls.name.length, `empty static name on ${cls}`).toBeGreaterThan(0)
		}
	})

	it('every repository class has a non-empty static provider', () => {
		for (const cls of repoClasses) {
			expect(
				typeof cls.provider,
				`missing static provider on ${cls.name}`
			).toBe('string')
			expect(
				cls.provider.length,
				`empty static provider on ${cls.name}`
			).toBeGreaterThan(0)
		}
	})

	it('non-shared static name values are unique across repository classes', () => {
		const seen = new Map<string, string>()
		for (const cls of repoClasses) {
			if (SHARED_NAMES.has(cls.name)) continue
			expect(
				seen.has(cls.name),
				`duplicate static name "${cls.name}" — found on more than one non-shared repository`
			).toBe(false)
			seen.set(cls.name, cls.name)
		}
	})

	it('the full set of repository static names matches the expected map', () => {
		const names = repoClasses.map(c => c.name).sort()
		expect(names).toEqual([
			'audit', // MongoAuditRepository
			'audit', // PostgresAuditRepository
			'membership',
			'module',
			'organization',
			'passwordRecoveryToken',
			'permission',
			'role',
			'session',
			'signUpVerificationToken',
			'user'
		])
	})
})

describe('Use case wiring (R-DISC-01)', () => {
	const discoveredKeys = Object.keys(useCases).sort()

	it('all discovered keys end with the UseCase suffix', () => {
		for (const key of discoveredKeys) {
			expect(
				key.endsWith('UseCase'),
				`"${key}" does not end with UseCase`
			).toBe(true)
		}
	})

	it('all discovered use cases are constructor functions', () => {
		for (const [key, Ctor] of Object.entries(useCases)) {
			expect(typeof Ctor, `"${key}" is not a function`).toBe('function')
		}
	})

	it('the full set of discovered use cases matches the expected list', () => {
		expect(discoveredKeys).toEqual([
			'AuditGetUseCase',
			'AuditListUseCase',
			'AuthLoginUseCase',
			'AuthLogoutUseCase',
			'AuthMeUseCase',
			'AuthPasswordRecoveryRequestUseCase',
			'AuthPasswordRecoveryVerifyUseCase',
			'AuthPasswordResetUseCase',
			'AuthSendPasswordResetConfirmationEmailUseCase',
			'AuthSendPasswordResetEmailUseCase',
			'AuthSignupUseCase',
			'AuthVerifyEmailUseCase',
			'MembershipCreateUseCase',
			'MembershipGetUseCase',
			'MembershipListUseCase',
			'MembershipModuleActivateUseCase',
			'MembershipModuleDeactivateUseCase',
			'MembershipSelectUseCase',
			'ModuleGetUseCase',
			'ModuleListUseCase',
			'OrganizationCreateUseCase',
			'OrganizationGetUseCase',
			'OrganizationListUseCase',
			'OrganizationUpdateUseCase',
			'PermissionCreateUseCase',
			'PermissionDeleteUseCase',
			'PermissionGetUseCase',
			'PermissionListUseCase',
			'PermissionUpdateUseCase',
			'RoleCreateUseCase',
			'RoleGetUseCase',
			'RoleListUseCase',
			'RoleUpdateUseCase',
			'UserCreateUseCase',
			'UserDeleteUseCase',
			'UserGetUseCase',
			'UserListUseCase',
			'UserSendWelcomeEmailUseCase',
			'UserUpdateUseCase'
		])
	})
})
