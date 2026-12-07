import { randomBytes } from 'node:crypto'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { INVITE_TOKEN_TTL_SECONDS } from '@/modules/auth/entities/InviteTokenRepositoryInterface'
import { BadRequestError } from '@/errors'
import { Job } from '@/lib/Job'
import { UseCase } from '@/lib/UseCase'
import {
	COMPENSATION_TYPES,
	SAGA_TYPES,
	USER_INVITE_STEP_NAMES
} from '@/modules/saga/sagaTypes'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { User } from '../../entities/User'
import { UserInviteJobInterface } from './UserInviteJobInterface'

export { INVITE_TOKEN_TTL_SECONDS }

export class UserInviteUseCase extends UseCase<UserInviteJobInterface> {
	static readonly permission: string = 'user.invite'

	constructor(container: DependencyContainer) {
		super(container)
	}

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: UserInviteJobInterface
	): Promise<UseCaseResponseInterface<User>> {
		const { email, name, surname } = job.getData()
		const userRepo = this.container.repositoryManager.get('user')
		const existingUser = await userRepo.findByEmail(email)
		if (existingUser) {
			throw new BadRequestError('Email already in use')
		}

		// Sentinel hash: the generated secret is never stored or exposed.
		const passwordHash = await this.container.libs.argon2.hash(
			randomBytes(32).toString('hex')
		)

		const sagaRepo = this.container.repositoryManager.get('saga')
		const inviteTokenRepo = this.container.repositoryManager.get('inviteToken')

		const { createdUser, sagaId } =
			await this.container.services.transactionRunner.withTransaction(
				async transaction => {
					const createdUser = await userRepo.create(
						{
							name,
							surname: surname || null,
							email,
							passwordHash,
							status: 'invited',
							emailVerifiedAt: null,
							config: {}
						},
						transaction
					)
					const saga = await sagaRepo.create(
						{
							type: SAGA_TYPES.userInvite,
							status: 'pending',
							context: { userId: createdUser.id, email: createdUser.email },
							steps: [
								{
									name: USER_INVITE_STEP_NAMES.createUser,
									status: 'completed',
									payload: { userId: createdUser.id },
									compensation: {
										type: COMPENSATION_TYPES.hardDeleteUser,
										userId: createdUser.id
									}
								},
								{
									name: USER_INVITE_STEP_NAMES.createInviteToken,
									status: 'pending',
									payload: { userId: createdUser.id }
								},
								{
									name: USER_INVITE_STEP_NAMES.dispatchInviteEmail,
									status: 'pending',
									payload: { userId: createdUser.id }
								}
							]
						},
						transaction
					)
					return { createdUser, sagaId: saga.id }
				}
			)

		let inviteToken: string
		try {
			inviteToken = await inviteTokenRepo.createToken(
				createdUser.id,
				INVITE_TOKEN_TTL_SECONDS
			)
			await sagaRepo.updateStepStatus(
				sagaId,
				USER_INVITE_STEP_NAMES.createInviteToken,
				{
					status: 'completed',
					payload: { userId: createdUser.id, token: inviteToken },
					attempts: 1
				}
			)
		} catch (tokenError) {
			await sagaRepo.updateStepStatus(
				sagaId,
				USER_INVITE_STEP_NAMES.createInviteToken,
				{
					status: 'failed',
					payload: { userId: createdUser.id },
					lastError:
						tokenError instanceof Error
							? tokenError.message
							: 'Invite token creation failed',
					attempts: 1
				}
			)
			await sagaRepo.updateInstanceStatus(sagaId, 'compensating')

			try {
				await this.container.services.transactionRunner.withTransaction(
					transaction => userRepo.hardDelete(createdUser.id, transaction)
				)
				await sagaRepo.updateStepStatus(
					sagaId,
					USER_INVITE_STEP_NAMES.createUser,
					{
						status: 'compensated',
						payload: { userId: createdUser.id },
						attempts: 1
					}
				)
				await sagaRepo.updateInstanceStatus(sagaId, 'compensated')
			} catch (deleteError) {
				await sagaRepo.updateStepStatus(
					sagaId,
					USER_INVITE_STEP_NAMES.createUser,
					{
						status: 'failed',
						payload: { userId: createdUser.id },
						lastError:
							deleteError instanceof Error
								? deleteError.message
								: 'Failed to compensate user creation',
						attempts: 1
					}
				)
				job.logger.error(
					{ error: deleteError, userId: createdUser.id },
					`Failed to roll back invited user ${createdUser.email}`
				)
			}

			await this.dispatchReconciler(job, sagaId)
			throw tokenError
		}

		try {
			const inviteJob = new Job({
				id: job.getId(),
				attempts: job.getAttempts(),
				logger: job.logger
			})
			inviteJob.setData({
				email: createdUser.email,
				name,
				token: inviteToken
			})
			await this.container.services.jobService.dispatchUseCase(
				'emails',
				STABLE_USE_CASE_IDS.user.sendInviteEmail,
				inviteJob,
				{ priority: 8, attempts: 5 }
			)
			await sagaRepo.updateStepStatus(
				sagaId,
				USER_INVITE_STEP_NAMES.dispatchInviteEmail,
				{
					status: 'completed',
					payload: { userId: createdUser.id },
					attempts: 1
				}
			)
			await sagaRepo.updateInstanceStatus(sagaId, 'completed')
		} catch (emailError) {
			await sagaRepo.updateStepStatus(
				sagaId,
				USER_INVITE_STEP_NAMES.dispatchInviteEmail,
				{
					status: 'failed',
					payload: { userId: createdUser.id },
					lastError:
						emailError instanceof Error
							? emailError.message
							: 'Invite-email dispatch failed',
					attempts: 1
				}
			)
			await sagaRepo.updateInstanceStatus(sagaId, 'in-progress')
			await this.dispatchReconciler(job, sagaId)
		}

		return {
			data: createdUser,
			metadata: {
				attempts: job.getAttempts(),
				message: 'User invitation created successfully.',
				status: createdUser.status
			}
		}
	}

	private async dispatchReconciler(
		job: UserInviteJobInterface,
		sagaId: string
	): Promise<void> {
		try {
			await this.container.services.jobService.dispatchJobScript(
				'maintenance',
				'SagaReconcileJob',
				job,
				{
					delayMs: 60_000,
					attempts: 5,
					backoff: { type: 'exponential', delayMs: 60_000 }
				}
			)
		} catch (dispatchError) {
			job.logger.error(
				{ error: dispatchError, sagaId },
				'Failed to dispatch invite saga reconciler'
			)
		}
	}
}
