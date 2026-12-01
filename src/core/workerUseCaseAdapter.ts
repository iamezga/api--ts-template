import { AppError, HttpStatusCode } from '@/errors'
import {
	LEGACY_USE_CASE_ALIASES,
	StableUseCaseId,
	UseCaseDescriptor
} from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import {
	LegacyUseCaseJobPayload,
	UseCaseJobPayload
} from '@/types/jobScript/JobPayload'

interface LegacyJobLogger {
	warn(binding: Record<string, unknown>, message: string): unknown
}

export function resolveWorkerUseCase(
	payload: UseCaseJobPayload | LegacyUseCaseJobPayload,
	logger?: LegacyJobLogger
): UseCaseDescriptor {
	if ('useCaseId' in payload) {
		try {
			return applicationRegistry.getUseCase(payload.useCaseId)
		} catch {
			throw new AppError(
				`Unknown use-case identifier: "${payload.useCaseId}"`,
				HttpStatusCode.INTERNAL_SERVER_ERROR
			)
		}
	}

	const useCaseId = LEGACY_USE_CASE_ALIASES[
		payload.useCaseName as keyof typeof LEGACY_USE_CASE_ALIASES
	] as StableUseCaseId | undefined

	if (!useCaseId) {
		throw new AppError(
			`Unknown use-case identifier: "${payload.useCaseName}"`,
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	logger?.warn(
		{
			legacyUseCaseName: payload.useCaseName,
			useCaseId
		},
		'Legacy use-case job identifier used'
	)

	return applicationRegistry.getUseCase(useCaseId)
}
