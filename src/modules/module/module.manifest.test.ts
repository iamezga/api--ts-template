import { describe, expect, it } from 'vitest'
import { applicationManifest, applicationRegistry } from '../applicationManifest'
import { STABLE_USE_CASE_IDS } from '@/core/registry'

describe('module manifest', () => {
	it('composes all pilot use cases and their repositories', () => {
		expect(applicationManifest.modules).toHaveLength(9)
		expect(applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.module.get).id).toBe(
			'module.get'
		)
		expect(
			applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.module.list).id
		).toBe('module.list')
		expect(applicationRegistry.getRepository('module')).toBeDefined()
	})

	it('binds handlers, rules, and permission metadata in one descriptor', () => {
		const descriptor = applicationRegistry.getUseCase(
			STABLE_USE_CASE_IDS.module.get
		)

		expect(descriptor.handler.name).toBe('ModuleGetUseCase')
		expect(descriptor.rules).toBe(
			applicationRegistry.getRules(STABLE_USE_CASE_IDS.module.get)
		)
		expect(descriptor.permission).toBe('module.get')
		expect(applicationRegistry.getPermission(STABLE_USE_CASE_IDS.module.get)).toBe(
			'module.get'
		)
	})

	it('keeps stable semantic IDs independent from legacy names', () => {
		expect(
			applicationRegistry.resolve('ModuleGetUseCase').id
		).toBe(STABLE_USE_CASE_IDS.module.get)
		expect(applicationRegistry.resolve('module.get').id).toBe(
			STABLE_USE_CASE_IDS.module.get
		)
		expect(() => applicationRegistry.resolve('ModuleMissingUseCase')).toThrow(
			'Use-case identifier "ModuleMissingUseCase" is not registered'
		)
	})

	it('resolves the existing legacy consumer names', () => {
		expect(applicationRegistry.resolve('ModuleGetUseCase').handler.name).toBe(
			'ModuleGetUseCase'
		)
		expect(applicationRegistry.resolve('ModuleListUseCase').handler.name).toBe(
			'ModuleListUseCase'
		)
	})
})
