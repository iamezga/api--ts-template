/**
 * Wiring integration tests
 *
 * Guards the explicit application manifest and stable semantic IDs.
 */
import { applicationManifest } from '@/modules/applicationManifest'
import { applicationRegistry } from '@/modules/applicationManifest'
import { UseCaseDescriptor } from '@/core/registry'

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
			'billing',
			'inviteToken',
			'membership',
			'module',
			'organization',
			'passwordRecoveryToken',
			'permission',
			'role',
			'saga',
			'session',
			'signUpVerificationToken',
			'task',
			'user'
		])
	})
})

describe('Use case wiring (R-DISC-01)', () => {
	it('every manifest use case is registered once by stable ID', () => {
		const descriptors = applicationManifest.modules.flatMap(module => [
			...module.useCases
		]) as readonly UseCaseDescriptor[]
		const ids = descriptors.map(descriptor => descriptor.id).sort()

		expect(new Set(ids).size).toBe(ids.length)
		expect(ids).toHaveLength(57)

		for (const descriptor of descriptors) {
			expect(applicationRegistry.getUseCase(descriptor.id).handler).toBe(
				descriptor.handler
			)
		}
	})

	it('reports deterministic startup wiring counts', () => {
		expect(applicationRegistry.getWiringReport()).toEqual({
			moduleCount: 12,
			useCaseCount: 57,
			repositoryBindingCount: 15,
			repositoryCount: 14
		})
	})
})
