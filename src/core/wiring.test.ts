/**
 * Wiring integration tests
 *
 * Guards against silent discovery breaks caused by renaming a repository's
 * `static name` or a use case's export name without updating the wiring.
 */
import { useCases } from '@/modules'
import { applicationManifest } from '@/modules/applicationManifest'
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
	it('all discovered use cases are constructor functions', () => {
		for (const [key, Ctor] of Object.entries(useCases)) {
			expect(typeof Ctor, `"${key}" is not a function`).toBe('function')
		}
	})

	it('every manifest use case is registered once by stable ID', () => {
		const descriptors = applicationManifest.modules.flatMap(module => [
			...module.useCases
		]) as readonly UseCaseDescriptor[]
		const ids = descriptors.map(descriptor => descriptor.id).sort()

		expect(new Set(ids).size).toBe(ids.length)
		expect(ids).toHaveLength(39)

		for (const descriptor of descriptors) {
			expect(useCases[descriptor.id]).toBe(descriptor.handler)
			for (const alias of descriptor.aliases ?? []) {
				expect(useCases[alias]).toBe(descriptor.handler)
			}
		}
	})
})
