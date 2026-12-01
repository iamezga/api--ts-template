import { describe, expect, it, vi } from 'vitest'
import { STABLE_USE_CASE_IDS } from './registry'
import { resolveWorkerUseCase } from './workerUseCaseAdapter'

const jobData = {
	id: 'job-1',
	payload: {},
	meta: {}
}

describe('resolveWorkerUseCase', () => {
	it('resolves current semantic payload IDs', () => {
		const descriptor = resolveWorkerUseCase({
			payloadVersion: 1,
			jobType: 'useCase',
			useCaseId: STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
			jobData
		})

		expect(descriptor.id).toBe(STABLE_USE_CASE_IDS.user.sendWelcomeEmail)
	})

	it('resolves legacy class-name payloads and logs alias usage', () => {
		const warn = vi.fn()

		const descriptor = resolveWorkerUseCase(
			{
				jobType: 'useCase',
				useCaseName: 'UserSendWelcomeEmailUseCase',
				jobData
			},
			{ warn }
		)

		expect(descriptor.id).toBe(STABLE_USE_CASE_IDS.user.sendWelcomeEmail)
		expect(warn).toHaveBeenCalledWith(
			{
				legacyUseCaseName: 'UserSendWelcomeEmailUseCase',
				useCaseId: STABLE_USE_CASE_IDS.user.sendWelcomeEmail
			},
			'Legacy use-case job identifier used'
		)
	})

	it('fails loudly for unknown identifiers', () => {
		expect(() =>
			resolveWorkerUseCase({
				jobType: 'useCase',
				useCaseName: 'UnknownUseCase',
				jobData
			})
		).toThrow('Unknown use-case identifier: "UnknownUseCase"')
	})
})
