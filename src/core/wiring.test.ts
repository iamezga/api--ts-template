/**
 * Wiring integration tests
 *
 * Guards against silent discovery breaks caused by renaming a repository's
 * `static name` or a use case's export name without updating the wiring.
 */
import { useCases } from '@/modules'
import { applicationManifest } from '@/modules/applicationManifest'

describe('Repository wiring (R-DISC-01)', () => {
	it('all repositories are declared by manifests', () => {
		const keys: string[] = []
		for (const module of applicationManifest.modules) {
			for (const binding of module.repositories) {
				if (
					typeof binding === 'object' &&
					binding !== null &&
					'key' in binding &&
					typeof binding.key === 'string'
				) {
					keys.push(binding.key)
				}
			}
		}
		keys.sort()

		expect(keys).toEqual([
			'audit',
			'audit',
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
