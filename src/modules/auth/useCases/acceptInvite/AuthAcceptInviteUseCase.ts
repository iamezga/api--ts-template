import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { BadRequestError } from '@/errors'
import { Job } from '@/lib/Job'
import { UseCase } from '@/lib/UseCase'
import { InviteTokenRepositoryInterface } from '@/modules/auth/entities/InviteTokenRepositoryInterface'
import {
	SAGA_TYPES,
	USER_INVITE_ACCEPT_STEP_NAMES
} from '@/modules/saga/sagaTypes'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { AuthAcceptInviteJobInterface } from './AuthAcceptInviteJobInterface'

export class AuthAcceptInviteUseCase extends UseCase<AuthAcceptInviteJobInterface> {
	static readonly permission: string | undefined = undefined

	constructor(container: DependencyContainer) {
		super(container)
	}

	static async getPermissionValidationData(
		_job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return { data: {}, schema: {} }
	}

	async run(
		job: AuthAcceptInviteJobInterface
	): Promise<UseCaseResponseInterface<{ message: string }>> {
		const { token, password } = job.getData()
		const inviteTokenRepository: InviteTokenRepositoryInterface =
			this.container.repositoryManager.get('inviteToken')

		const userId = await inviteTokenRepository.verifyAndGetUserId(token)
		if (!userId) {
			throw new BadRequestError('Invalid or expired invite token')
		}

		const userRepository = this.container.repositoryManager.get('user')
		const user = await userRepository.findById(userId)
		if (!user || user.status !== 'invited' || user.deletedAt) {
			throw new BadRequestError(
				'The invite is invalid or has already been used'
			)
		}

		const passwordHash = await this.container.libs.argon2.hash(password)
		const sagaRepository = this.container.repositoryManager.get('saga')
		const saga =
			await this.container.services.transactionRunner.withTransaction(
				async transaction => {
					const createdSaga = await sagaRepository.create(
						{
							type: SAGA_TYPES.userInviteAccept,
							status: 'pending',
							context: { userId, email: user.email },
							steps: [
								{
									name: USER_INVITE_ACCEPT_STEP_NAMES.activateUser,
									status: 'completed',
									payload: { userId }
								},
								{
									name: USER_INVITE_ACCEPT_STEP_NAMES.consumeInviteTokens,
									status: 'pending',
									payload: { userId }
								},
								{
									name: USER_INVITE_ACCEPT_STEP_NAMES.sendWelcomeEmail,
									status: 'pending',
									payload: { userId }
								}
							]
						},
						transaction
					)
					await userRepository.update(
						userId,
						{
							passwordHash,
							status: 'active',
							emailVerifiedAt: new Date()
						},
						transaction
					)
					return createdSaga
				}
			)

		let recoveryPending = false

		try {
			await inviteTokenRepository.deleteToken(token)
			await inviteTokenRepository.deleteAllUserTokens(userId)
			await sagaRepository.updateStepStatus(
				saga.id,
				USER_INVITE_ACCEPT_STEP_NAMES.consumeInviteTokens,
				{
					status: 'completed',
					payload: { userId },
					attempts: 1
				}
			)
		} catch (error) {
			recoveryPending = true
			await this.markAcceptInviteStepFailed(
				saga.id,
				USER_INVITE_ACCEPT_STEP_NAMES.consumeInviteTokens,
				error
			)
		}

		try {
			const welcomeJob = new Job({
				id: job.getId(),
				attempts: job.getAttempts(),
				logger: job.logger
			})
			welcomeJob.setData({ email: user.email, name: user.name })
			await this.container.services.jobService.dispatchUseCase(
				'emails',
				STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
				welcomeJob,
				{ priority: 8, attempts: 5 }
			)
			await sagaRepository.updateStepStatus(
				saga.id,
				USER_INVITE_ACCEPT_STEP_NAMES.sendWelcomeEmail,
				{
					status: 'completed',
					payload: { userId },
					attempts: 1
				}
			)
			if (!recoveryPending) {
				await sagaRepository.updateInstanceStatus(saga.id, 'completed')
			}
		} catch (error) {
			await this.markAcceptInviteStepFailed(
				saga.id,
				USER_INVITE_ACCEPT_STEP_NAMES.sendWelcomeEmail,
				error
			)
		}

		return {
			data: {
				message: 'Invite accepted. Your account is now active.'
			},
			metadata: {
				acceptedAt: new Date().toISOString()
			}
		}
	}

	private async markAcceptInviteStepFailed(
		sagaId: string,
		stepName:
			| typeof USER_INVITE_ACCEPT_STEP_NAMES.consumeInviteTokens
			| typeof USER_INVITE_ACCEPT_STEP_NAMES.sendWelcomeEmail,
		error: unknown
	): Promise<void> {
		const sagaRepository = this.container.repositoryManager.get('saga')
		const message =
			error instanceof Error ? error.message : 'Invite acceptance step failed'

		try {
			await sagaRepository.updateStepStatus(sagaId, stepName, {
				status: 'failed',
				lastError: message,
				attempts: 1
			})
			await sagaRepository.updateInstanceStatus(sagaId, 'in-progress')
		} catch (sagaError) {
			this.container.logger.error(
				{ error: sagaError, sagaId, stepName },
				'Failed to persist invite-accept recovery step failure'
			)
		}

		try {
			await this.container.services.jobService.dispatchJobScript(
				'maintenance',
				'SagaReconcileJob',
				new Job({
					id: sagaId,
					attempts: 0,
					logger: this.container.logger
				}),
				{
					delayMs: 60_000,
					attempts: 5,
					backoff: { type: 'exponential', delayMs: 60_000 }
				}
			)
		} catch (dispatchError) {
			this.container.logger.error(
				{ error: dispatchError, sagaId, stepName },
				'Failed to dispatch invite-accept saga reconciler'
			)
		}
	}
}
