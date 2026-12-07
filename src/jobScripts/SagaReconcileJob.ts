import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { Job } from '@/lib/Job'
import { INVITE_TOKEN_TTL_SECONDS } from '@/modules/auth/entities/InviteTokenRepositoryInterface'
import { SagaInstance, SagaStep } from '@/modules/saga/entities/Saga'
import {
	COMPENSATION_TYPES,
	PASSWORD_RESET_STEP_NAMES,
	SAGA_TYPES,
	SIGNUP_STEP_NAMES,
	USER_INVITE_STEP_NAMES,
	USER_INVITE_ACCEPT_STEP_NAMES
} from '@/modules/saga/sagaTypes'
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
			if (
				saga.type === SAGA_TYPES.authPasswordReset &&
				saga.status === 'compensating'
			) {
				await this.deadLetter(
					saga,
					'Unexpected compensating password-reset saga',
					context
				)
				continue
			}

			if (
				saga.type === SAGA_TYPES.userInviteAccept &&
				saga.status === 'compensating'
			) {
				await this.deadLetter(
					saga,
					'Unexpected compensating invite-accept saga',
					context
				)
				continue
			}

			if (saga.status === 'compensating') {
				const resolved = await this.compensate(saga, context)
				if (!resolved) unresolved++
				continue
			}

			if (saga.status === 'pending') {
				await sagaRepo.updateInstanceStatus(saga.id, 'in-progress')
			}

			let resolved: boolean
			if (saga.type === SAGA_TYPES.authSignup) {
				resolved = await this.resumeSignup(saga, context)
			} else if (saga.type === SAGA_TYPES.authPasswordReset) {
				resolved = await this.resumePasswordReset(saga, context)
			} else if (saga.type === SAGA_TYPES.userInvite) {
				resolved = await this.resumeUserInvite(saga, context)
			} else if (saga.type === SAGA_TYPES.userInviteAccept) {
				resolved = await this.resumeUserInviteAccept(saga, context)
			} else {
				await this.deadLetter(
					saga,
					`Unsupported saga type: ${saga.type}`,
					context
				)
				resolved = true
			}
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

	private async resumeUserInviteAccept(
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

		const consumeStep = saga.steps.find(
			step => step.name === USER_INVITE_ACCEPT_STEP_NAMES.consumeInviteTokens
		)
		if (consumeStep && consumeStep.status !== 'completed') {
			try {
				const tokenRepo = container.repositoryManager.get('inviteToken')
				await tokenRepo.deleteAllUserTokens(userId)
				await sagaRepo.updateStepStatus(
					saga.id,
					USER_INVITE_ACCEPT_STEP_NAMES.consumeInviteTokens,
					{
						status: 'completed',
						payload: { userId },
						attempts: consumeStep.attempts + 1
					}
				)
			} catch (error) {
				const resolved = await this.markInviteAcceptStepFailure(
					saga,
					consumeStep,
					error,
					context
				)
				return resolved
			}
		}

		const welcomeStep = saga.steps.find(
			step => step.name === USER_INVITE_ACCEPT_STEP_NAMES.sendWelcomeEmail
		)
		if (welcomeStep && welcomeStep.status !== 'completed') {
			try {
				const userRepo = container.repositoryManager.get('user')
				const user = await userRepo.findById(userId)
				const welcomeJob = new Job({
					id: saga.id,
					attempts: welcomeStep.attempts,
					logger
				})
				welcomeJob.setData({
					email: email ?? user?.email ?? '',
					name: user?.name ?? ''
				})
				await container.services.jobService.dispatchUseCase(
					'emails',
					STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
					welcomeJob,
					{ priority: 8, attempts: 5 }
				)
				await sagaRepo.updateStepStatus(
					saga.id,
					USER_INVITE_ACCEPT_STEP_NAMES.sendWelcomeEmail,
					{
						status: 'completed',
						payload: { userId },
						attempts: welcomeStep.attempts + 1
					}
				)
			} catch (error) {
				const resolved = await this.markInviteAcceptStepFailure(
					saga,
					welcomeStep,
					error,
					context
				)
				return resolved
			}
		}

		await sagaRepo.updateInstanceStatus(saga.id, 'completed')
		return true
	}

	private async markInviteAcceptStepFailure(
		saga: SagaInstance,
		step: SagaStep,
		error: unknown,
		context: JobScriptContext
	): Promise<boolean> {
		const { container, logger } = context
		const sagaRepo = container.repositoryManager.get('saga')
		const attempts = step.attempts + 1
		const message =
			error instanceof Error
				? error.message
				: 'Invite-accept recovery step failed'

		await sagaRepo.updateStepStatus(saga.id, step.name, {
			status: 'failed',
			payload: { userId: getStringField(saga.context, 'userId') },
			lastError: message,
			attempts
		})
		await sagaRepo.updateInstanceStatus(saga.id, 'in-progress')
		logger.error(
			{ error, sagaId: saga.id, step: step.name, attempts },
			'Invite-accept saga recovery step failed'
		)

		if (attempts >= MAX_ATTEMPTS) {
			await this.deadLetter(saga, message, context)
			return true
		}
		return false
	}

	private async resumeUserInvite(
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
			step => step.name === USER_INVITE_STEP_NAMES.createInviteToken
		)
		let inviteToken: string | null = null
		if (
			tokenStep &&
			tokenStep.status !== 'completed' &&
			tokenStep.status !== 'skipped'
		) {
			const tokenRepo = container.repositoryManager.get('inviteToken')
			const storedToken = getStringField(tokenStep.payload, 'token')
			try {
				if (
					storedToken &&
					(await tokenRepo.verifyAndGetUserId(storedToken)) === userId
				) {
					inviteToken = storedToken
				} else {
					inviteToken = await tokenRepo.createToken(
						userId,
						INVITE_TOKEN_TTL_SECONDS
					)
				}
				await sagaRepo.updateStepStatus(
					saga.id,
					USER_INVITE_STEP_NAMES.createInviteToken,
					{
						status: 'completed',
						payload: { userId, token: inviteToken },
						attempts: tokenStep.attempts + 1
					}
				)
			} catch (error) {
				const attempts = tokenStep.attempts + 1
				await sagaRepo.updateStepStatus(
					saga.id,
					USER_INVITE_STEP_NAMES.createInviteToken,
					{
						status: 'failed',
						payload: { userId },
						lastError:
							error instanceof Error
								? error.message
								: 'Invite token creation failed',
						attempts
					}
				)
				await sagaRepo.updateInstanceStatus(saga.id, 'compensating')
				logger.error(
					{ error, sagaId: saga.id, userId, attempts },
					'Saga invite-token step failed'
				)
				return this.compensate({ ...saga, status: 'compensating' }, context)
			}
		}

		const emailStep = saga.steps.find(
			step => step.name === USER_INVITE_STEP_NAMES.dispatchInviteEmail
		)
		if (
			emailStep &&
			emailStep.status !== 'completed' &&
			emailStep.status !== 'skipped'
		) {
			try {
				const tokenStepCompleted = saga.steps.find(
					step => step.name === USER_INVITE_STEP_NAMES.createInviteToken
				)
				const token =
					inviteToken ?? getStringField(tokenStepCompleted?.payload, 'token')
				if (!token) throw new Error('Missing invite token in saga')

				const userRepo = container.repositoryManager.get('user')
				const user = await userRepo.findById(userId)
				const inviteJob = new Job({
					id: saga.id,
					attempts: emailStep.attempts,
					logger
				})
				inviteJob.setData({
					email: email ?? user?.email ?? '',
					name: user?.name ?? '',
					token
				})
				await container.services.jobService.dispatchUseCase(
					'emails',
					STABLE_USE_CASE_IDS.user.sendInviteEmail,
					inviteJob,
					{ priority: 8, attempts: 5 }
				)
				await sagaRepo.updateStepStatus(
					saga.id,
					USER_INVITE_STEP_NAMES.dispatchInviteEmail,
					{
						status: 'completed',
						payload: { userId },
						attempts: emailStep.attempts + 1
					}
				)
				await sagaRepo.updateInstanceStatus(saga.id, 'completed')
				return true
			} catch (error) {
				const attempts = emailStep.attempts + 1
				const message =
					error instanceof Error
						? error.message
						: 'Invite-email dispatch failed'
				await sagaRepo.updateStepStatus(
					saga.id,
					USER_INVITE_STEP_NAMES.dispatchInviteEmail,
					{
						status: 'failed',
						payload: { userId },
						lastError: message,
						attempts
					}
				)
				logger.error(
					{ error, sagaId: saga.id, userId, attempts },
					'Saga invite-email step failed'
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

	private async resumeSignup(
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
			step => step.name === SIGNUP_STEP_NAMES.createVerificationToken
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
					await sagaRepo.updateStepStatus(
						saga.id,
						SIGNUP_STEP_NAMES.createVerificationToken,
						{
							status: 'completed',
							payload: { userId, token: storedToken },
							attempts: tokenStep.attempts + 1
						}
					)
				} else {
					const token = await tokenRepo.createToken(userId)
					verificationToken = token
					await sagaRepo.updateStepStatus(
						saga.id,
						SIGNUP_STEP_NAMES.createVerificationToken,
						{
							status: 'completed',
							payload: { userId, token },
							attempts: tokenStep.attempts + 1
						}
					)
				}
			} catch (error) {
				const attempts = tokenStep.attempts + 1
				const message =
					error instanceof Error
						? error.message
						: 'Verification token creation failed'
				await sagaRepo.updateStepStatus(
					saga.id,
					SIGNUP_STEP_NAMES.createVerificationToken,
					{
						status: 'failed',
						payload: { userId },
						lastError: message,
						attempts
					}
				)
				await sagaRepo.updateInstanceStatus(saga.id, 'compensating')
				logger.error(
					{ error, sagaId: saga.id, userId, attempts },
					'Saga verification-token step failed'
				)
				return this.compensate({ ...saga, status: 'compensating' }, context)
			}
		}

		const welcomeStep = saga.steps.find(
			step => step.name === SIGNUP_STEP_NAMES.dispatchWelcomeEmail
		)
		if (
			welcomeStep &&
			welcomeStep.status !== 'completed' &&
			welcomeStep.status !== 'skipped'
		) {
			try {
				const tokenStepCompleted = saga.steps.find(
					step => step.name === SIGNUP_STEP_NAMES.createVerificationToken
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
				await sagaRepo.updateStepStatus(
					saga.id,
					SIGNUP_STEP_NAMES.dispatchWelcomeEmail,
					{
						status: 'completed',
						payload: { userId },
						attempts: welcomeStep.attempts + 1
					}
				)
				await sagaRepo.updateInstanceStatus(saga.id, 'completed')
				return true
			} catch (error) {
				const attempts = welcomeStep.attempts + 1
				const message =
					error instanceof Error
						? error.message
						: 'Welcome-email dispatch failed'
				await sagaRepo.updateStepStatus(
					saga.id,
					SIGNUP_STEP_NAMES.dispatchWelcomeEmail,
					{
						status: 'failed',
						payload: { userId },
						lastError: message,
						attempts
					}
				)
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

	private async resumePasswordReset(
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

		const consumeStep = saga.steps.find(
			step => step.name === PASSWORD_RESET_STEP_NAMES.consumeRecoveryTokens
		)
		if (consumeStep && consumeStep.status !== 'completed') {
			try {
				const tokenRepo = container.repositoryManager.get(
					'passwordRecoveryToken'
				)
				await tokenRepo.deleteAllUserTokens(userId)
				await sagaRepo.updateStepStatus(
					saga.id,
					PASSWORD_RESET_STEP_NAMES.consumeRecoveryTokens,
					{
						status: 'completed',
						payload: { userId },
						attempts: consumeStep.attempts + 1
					}
				)
			} catch (error) {
				const resolved = await this.markPasswordResetStepFailure(
					saga,
					consumeStep,
					error,
					context
				)
				return resolved
			}
		}

		const revokeStep = saga.steps.find(
			step => step.name === PASSWORD_RESET_STEP_NAMES.revokeSessions
		)
		if (revokeStep && revokeStep.status !== 'completed') {
			try {
				const sessionRepo = container.repositoryManager.get('session')
				await sessionRepo.deleteAllUserSessions(userId)
				await sagaRepo.updateStepStatus(
					saga.id,
					PASSWORD_RESET_STEP_NAMES.revokeSessions,
					{
						status: 'completed',
						payload: { userId },
						attempts: revokeStep.attempts + 1
					}
				)
			} catch (error) {
				const resolved = await this.markPasswordResetStepFailure(
					saga,
					revokeStep,
					error,
					context
				)
				return resolved
			}
		}

		const confirmationStep = saga.steps.find(
			step => step.name === PASSWORD_RESET_STEP_NAMES.sendConfirmation
		)
		if (confirmationStep && confirmationStep.status !== 'completed') {
			try {
				const userRepo = container.repositoryManager.get('user')
				const user = await userRepo.findById(userId)
				const confirmationJob = new Job({
					id: saga.id,
					attempts: confirmationStep.attempts,
					logger
				})
				confirmationJob.setData({
					email: email ?? user?.email ?? '',
					name: user?.name ?? ''
				})
				await container.services.jobService.dispatchUseCase(
					'emails',
					STABLE_USE_CASE_IDS.auth.sendPasswordResetConfirmationEmail,
					confirmationJob,
					{
						priority: 8,
						attempts: 5
					}
				)
				await sagaRepo.updateStepStatus(
					saga.id,
					PASSWORD_RESET_STEP_NAMES.sendConfirmation,
					{
						status: 'completed',
						payload: { userId },
						attempts: confirmationStep.attempts + 1
					}
				)
			} catch (error) {
				const resolved = await this.markPasswordResetStepFailure(
					saga,
					confirmationStep,
					error,
					context
				)
				return resolved
			}
		}

		await sagaRepo.updateInstanceStatus(saga.id, 'completed')
		return true
	}

	private async markPasswordResetStepFailure(
		saga: SagaInstance,
		step: SagaStep,
		error: unknown,
		context: JobScriptContext
	): Promise<boolean> {
		const { container, logger } = context
		const sagaRepo = container.repositoryManager.get('saga')
		const attempts = step.attempts + 1
		const message =
			error instanceof Error
				? error.message
				: 'Password-reset recovery step failed'

		await sagaRepo.updateStepStatus(saga.id, step.name, {
			status: 'failed',
			payload: { userId: getStringField(saga.context, 'userId') },
			lastError: message,
			attempts
		})
		await sagaRepo.updateInstanceStatus(saga.id, 'in-progress')
		logger.error(
			{ error, sagaId: saga.id, step: step.name, attempts },
			'Password-reset saga recovery step failed'
		)

		if (attempts >= MAX_ATTEMPTS) {
			await this.deadLetter(saga, message, context)
			return true
		}
		return false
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
			if (
				step.name !== SIGNUP_STEP_NAMES.createUser ||
				getStringField(step.compensation, 'type') !==
					COMPENSATION_TYPES.hardDeleteUser
			)
				continue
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
				await sagaRepo.updateStepStatus(saga.id, SIGNUP_STEP_NAMES.createUser, {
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
				await sagaRepo.updateStepStatus(saga.id, SIGNUP_STEP_NAMES.createUser, {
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
