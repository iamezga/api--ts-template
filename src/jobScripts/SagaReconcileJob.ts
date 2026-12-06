import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { Job } from '@/lib/Job'
import { SagaInstance, SagaStep } from '@/modules/saga/entities/Saga'
import {
	JobScriptContext,
	JobScriptInterface,
	JobScriptPayload
} from '@/types/jobScript/JobScriptInterface'

const DEFAULT_STALE_AFTER_MS = 60_000
const DEFAULT_LIMIT = 50
const MAX_ATTEMPTS = 5

const getStringField = (
	value: SagaInstance['context'] | SagaStep['payload'] | undefined,
	key: string
): string | null => {
	if (
		value !== null &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		typeof value[key] === 'string'
	) {
		return value[key] as string
	}
	return null
}

export class SagaReconcileJob implements JobScriptInterface {
	public async run(
		payload: JobScriptPayload,
		context: JobScriptContext
	): Promise<unknown> {
		const { container, logger } = context
		const olderThanMs =
			typeof payload.olderThanMs === 'number'
				? payload.olderThanMs
				: DEFAULT_STALE_AFTER_MS
		const limit =
			typeof payload.limit === 'number' ? payload.limit : DEFAULT_LIMIT
		const sagaRepo = container.repositoryManager.get('saga')
		const sagas = await sagaRepo.findStale({
			statuses: ['pending', 'in-progress', 'compensating'],
			olderThanMs,
			limit
		})

		let unresolved = 0

		for (const saga of sagas) {
			if (saga.status === 'compensating') {
				const resolved = await this.compensate(saga, context)
				if (!resolved) unresolved++
				continue
			}

			if (saga.status === 'pending') {
				await sagaRepo.updateInstanceStatus(saga.id, 'in-progress')
			}

			const resolved = await this.resume(saga, context)
			if (!resolved) unresolved++
		}

		if (unresolved > 0) {
			await container.services.jobService.dispatchJobScript(
				'maintenance',
				'SagaReconcileJob',
				new Job({
					id: context.jobId ?? 'saga-reconciler',
					attempts: 0,
					logger
				}),
				{
					delayMs: 60_000,
					attempts: 5,
					backoff: { type: 'exponential', delayMs: 60_000 }
				}
			)
		}

		return { processed: sagas.length, unresolved }
	}

	private async resume(
		saga: SagaInstance,
		context: JobScriptContext
	): Promise<boolean> {
		const { container, logger } = context
		const sagaRepo = container.repositoryManager.get('saga')
		const userId = getStringField(saga.context, 'userId')
		const email = getStringField(saga.context, 'email')

		if (!userId) {
			await this.deadLetter(saga, 'Missing userId in saga context', context)
			return true
		}

		const tokenStep = saga.steps.find(
			step => step.name === 'createVerificationToken'
		)
		let verificationToken: string | null = null
		if (
			tokenStep &&
			tokenStep.status !== 'completed' &&
			tokenStep.status !== 'skipped'
		) {
			const tokenRepo = container.repositoryManager.get(
				'signUpVerificationToken'
			)
			const storedToken = getStringField(tokenStep.payload, 'token')

			try {
				if (
					storedToken &&
					(await tokenRepo.verifyAndGetUserId(storedToken)) === userId
				) {
					verificationToken = storedToken
					await sagaRepo.updateStepStatus(saga.id, 'createVerificationToken', {
						status: 'completed',
						payload: { userId, token: storedToken },
						attempts: tokenStep.attempts + 1
					})
				} else {
					const token = await tokenRepo.createToken(userId)
					verificationToken = token
					await sagaRepo.updateStepStatus(saga.id, 'createVerificationToken', {
						status: 'completed',
						payload: { userId, token },
						attempts: tokenStep.attempts + 1
					})
				}
			} catch (error) {
				const attempts = tokenStep.attempts + 1
				const message =
					error instanceof Error
						? error.message
						: 'Verification token creation failed'
				await sagaRepo.updateStepStatus(saga.id, 'createVerificationToken', {
					status: 'failed',
					payload: { userId },
					lastError: message,
					attempts
				})
				await sagaRepo.updateInstanceStatus(saga.id, 'compensating')
				logger.error(
					{ error, sagaId: saga.id, userId, attempts },
					'Saga verification-token step failed'
				)
				return this.compensate({ ...saga, status: 'compensating' }, context)
			}
		}

		const welcomeStep = saga.steps.find(
			step => step.name === 'dispatchWelcomeEmail'
		)
		if (
			welcomeStep &&
			welcomeStep.status !== 'completed' &&
			welcomeStep.status !== 'skipped'
		) {
			try {
				const tokenStepCompleted = saga.steps.find(
					step => step.name === 'createVerificationToken'
				)
				const token =
					verificationToken ??
					getStringField(tokenStepCompleted?.payload, 'token')
				if (!token) throw new Error('Missing verification token in saga')

				const userRepo = container.repositoryManager.get('user')
				const user = await userRepo.findById(userId)
				const welcomeJob = new Job({
					id: saga.id,
					attempts: welcomeStep.attempts,
					logger
				})
				welcomeJob.setData({
					email: email ?? user?.email ?? '',
					name: user?.name ?? '',
					token
				})

				await container.services.jobService.dispatchUseCase(
					'emails',
					STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
					welcomeJob
				)
				await sagaRepo.updateStepStatus(saga.id, 'dispatchWelcomeEmail', {
					status: 'completed',
					payload: { userId },
					attempts: welcomeStep.attempts + 1
				})
				await sagaRepo.updateInstanceStatus(saga.id, 'completed')
				return true
			} catch (error) {
				const attempts = welcomeStep.attempts + 1
				const message =
					error instanceof Error
						? error.message
						: 'Welcome-email dispatch failed'
				await sagaRepo.updateStepStatus(saga.id, 'dispatchWelcomeEmail', {
					status: 'failed',
					payload: { userId },
					lastError: message,
					attempts
				})
				logger.error(
					{ error, sagaId: saga.id, userId, attempts },
					'Saga welcome-email step failed'
				)
				if (attempts >= MAX_ATTEMPTS) {
					await this.deadLetter(saga, message, context)
					return true
				}
				return false
			}
		}

		await sagaRepo.updateInstanceStatus(saga.id, 'completed')
		return true
	}

	private async compensate(
		saga: SagaInstance,
		context: JobScriptContext
	): Promise<boolean> {
		const { container, logger } = context
		const sagaRepo = container.repositoryManager.get('saga')
		const compensationSteps = [...saga.steps]
			.reverse()
			.filter(
				step =>
					step.status !== 'compensated' &&
					step.status !== 'skipped' &&
					step.compensation !== null
			)

		for (const step of compensationSteps) {
			if (step.name !== 'createUser') continue
			const userId = getStringField(step.compensation, 'userId')
			if (!userId) {
				await this.deadLetter(saga, 'Missing compensation userId', context)
				return true
			}

			const attempts = step.attempts + 1
			try {
				await container.services.transactionRunner.withTransaction(
					transaction =>
						container.repositoryManager
							.get('user')
							.hardDelete(userId, transaction)
				)
				await sagaRepo.updateStepStatus(saga.id, 'createUser', {
					status: 'compensated',
					payload: { userId },
					attempts
				})
				await sagaRepo.updateInstanceStatus(saga.id, 'compensated')
				return true
			} catch (error) {
				const message =
					error instanceof Error
						? error.message
						: 'Failed to compensate user creation'
				await sagaRepo.updateStepStatus(saga.id, 'createUser', {
					status: 'failed',
					payload: { userId },
					lastError: message,
					attempts
				})
				logger.error(
					{ error, sagaId: saga.id, userId, attempts },
					'Saga user-compensation step failed'
				)
				if (attempts >= MAX_ATTEMPTS) {
					await this.deadLetter(saga, message, context)
					return true
				}
				return false
			}
		}

		await sagaRepo.updateInstanceStatus(saga.id, 'compensated')
		return true
	}

	private async deadLetter(
		saga: SagaInstance,
		message: string,
		context: JobScriptContext
	): Promise<void> {
		const { container, logger } = context
		await container.repositoryManager
			.get('saga')
			.updateInstanceStatus(saga.id, 'dead')
		logger.error(
			{ sagaId: saga.id, sagaType: saga.type, error: message },
			'Saga exhausted recovery attempts'
		)

		const job = new Job({
			id: saga.id,
			attempts: 0,
			logger
		})
		await container.services.auditService.record(
			'saga.dead_letter',
			job,
			'saga',
			saga.id,
			{ sagaType: saga.type, error: message },
			{ actorType: 'system' },
			{
				category: 'operational',
				severity: 'critical',
				result: { status: 'failed' }
			}
		)
	}
}
