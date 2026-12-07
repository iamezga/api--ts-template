import { describe, expect, it } from 'vitest'
import { createApplicationRegistry } from './applicationRegistry'
import { ModuleManifest } from './contracts'

describe('createApplicationRegistry', () => {
	it('skips malformed repository bindings', () => {
		const registry = createApplicationRegistry([
			{
				key: 'broken',
				kind: 'domain',
				useCases: [],
				repositories: [
					null,
					42,
					{ key: 42 },
					{ provider: 'postgres' },
					{ key: 'valid', provider: 'postgres', create: () => ({}) }
				]
			} as unknown as ModuleManifest
		])

		expect(registry.getWiringReport()).toEqual({
			moduleCount: 1,
			useCaseCount: 0,
			repositoryBindingCount: 1,
			repositoryCount: 1
		})
		expect(registry.getRepository('valid')).toEqual({
			key: 'valid',
			provider: 'postgres',
			create: expect.any(Function)
		})
	})
})
