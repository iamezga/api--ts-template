import { BadRequestError } from '@/errors'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { Job } from '@/lib/Job'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import {
	COMPENSATION_TYPES,
	SAGA_TYPES,
	SIGNUP_STEP_NAMES
} from '@/modules/saga/sagaTypes'
import { AuthSignupJobInterface } from './AuthSignupJobInterface'

/**
 * @class AuthSignupUseCase
 * @description Handles public user registration/signup without organizational context.
 * Creates a standalone user account with pending status and sends an email verification.
 * The user can later create their own organization or be invited to existing ones.
 * This use case is public (no permission required) and should be rate-limited.
 */
export class AuthSignupUseCase extends UseCase<AuthSignupJobInterface> {
	// No permission required for public signup
	static readonly permission: string | undefined = undefined

	constructor(container: DependencyContainer) {
		super(container)
	}

	/**
	 * No permission validation needed for public signup.
	 * @param {JobInterface} job - The job object containing the user context and request metadata.
	 * @param {DependencyContainer} container - The application's dependency container.
	 * @returns {Promise<UseCasePermissionValidationData>} Empty validation data since no permission is required.
	 */
	static async getPermissionValidationData(
		_job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return { schema: {}, data: {} }
	}

	/**
	 * Executes the business logic for user signup.
	 * Creates a user with pending status, generates an email verification token, and sends verification email.
	 *
	 * The Postgres saga instance is created in the same transaction as the user
	 * so a crash between the user commit and Redis token creation can be recovered.
	 *
	 * @param {AuthSignupJobInterface} job - The Job object containing the signup data.
	 * @returns {Promise<UseCaseResponseInterface<{ message: string }>>} A promise that resolves to success message.
	 * @throws {BadRequestError} If the email is already in use or if token creation fails.
	 */
	public async run(
		job: AuthSignupJobInterface
	): Promise<UseCaseResponseInterface<{ message: string }>> {
		const { email, password, name, surname } = job.getData()

		const userRepo = this.container.repositoryManager.get('user')
		// Check if email is already in use globally
		const existingUser = await userRepo.findByEmail(email)
		if (existingUser) {
			throw new BadRequestError('Email already in use')
		}

		const passwordHash = await this.container.libs.argon2.hash(password)

		const newUserData = {
			name,
			surname: surname || null,
			email,
			passwordHash,
			status: 'pending',
			config: {}
		}

		const sagaRepo = this.container.repositoryManager.get('saga')

		const { createdUser, sagaId } =
			await this.container.services.transactionRunner.withTransaction(
				async transaction => {
					const createdUser = await userRepo.create(newUserData, transaction)
					const saga = await sagaRepo.create(
						{
							type: SAGA_TYPES.authSignup,
							status: 'pending',
							context: {
								userId: createdUser.id,
								email: createdUser.email
							},
							steps: [
								{
									name: SIGNUP_STEP_NAMES.createUser,
									status: 'completed',
									payload: { userId: createdUser.id },
									compensation: {
										type: COMPENSATION_TYPES.hardDeleteUser,
										userId: createdUser.id
									}
								},
								{
									name: SIGNUP_STEP_NAMES.createVerificationToken,
									status: 'pending',
									payload: { userId: createdUser.id }
								},
								{
									name: SIGNUP_STEP_NAMES.dispatchWelcomeEmail,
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

		const signUpVerificationTokenRepo = this.container.repositoryManager.get(
			'signUpVerificationToken'
		)

		let verificationToken: string
		try {
			verificationToken = await signUpVerificationTokenRepo.createToken(
				createdUser.id
			)
			await sagaRepo.updateStepStatus(
				sagaId,
				SIGNUP_STEP_NAMES.createVerificationToken,
				{
					status: 'completed',
					payload: { userId: createdUser.id, token: verificationToken }
				}
			)
		} catch (tokenError) {
			job.logger.error(
				{ error: tokenError, userId: createdUser.id },
				`Verification token creation failed for ${createdUser.email}; compensating user creation`
			)
			await sagaRepo.updateStepStatus(
				sagaId,
				SIGNUP_STEP_NAMES.createVerificationToken,
				{
					status: 'failed',
					payload: { userId: createdUser.id },
					lastError:
						tokenError instanceof Error
							? tokenError.message
							: 'Verification token creation failed',
					attempts: 1
				}
			)
			await sagaRepo.updateInstanceStatus(sagaId, 'compensating')

			try {
				await this.container.services.transactionRunner.withTransaction(
					transaction => userRepo.hardDelete(createdUser.id, transaction)
				)
				await sagaRepo.updateStepStatus(sagaId, SIGNUP_STEP_NAMES.createUser, {
					status: 'compensated',
					payload: { userId: createdUser.id },
					attempts: 1
				})
				await sagaRepo.updateInstanceStatus(sagaId, 'compensated')
			} catch (deleteErr) {
				await sagaRepo.updateStepStatus(sagaId, SIGNUP_STEP_NAMES.createUser, {
					status: 'failed',
					payload: { userId: createdUser.id },
					lastError:
						deleteErr instanceof Error
							? deleteErr.message
							: 'Failed to compensate user creation',
					attempts: 1
				})
				job.logger.error(
					{ error: deleteErr, userId: createdUser.id },
					`Failed to rollback user creation for ${createdUser.email}`
				)
			}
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
					'Failed to dispatch saga reconciler after compensation failure'
				)
			}
			throw tokenError
		}

		const welcomeJob = new Job({
			id: job.getId(),
			attempts: job.getAttempts(),
			logger: job.logger
		})
		welcomeJob.setData({
			email: createdUser.email,
			name,
			token: verificationToken
		})
		await this.container.services.jobService.dispatchUseCase(
			'emails',
			STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
			welcomeJob
		)
		await sagaRepo.updateStepStatus(
			sagaId,
			SIGNUP_STEP_NAMES.dispatchWelcomeEmail,
			{
				status: 'completed',
				payload: { userId: createdUser.id }
			}
		)
		await sagaRepo.updateInstanceStatus(sagaId, 'completed')
		return {
			data: {
				message:
					'Signup successful. Please check your email to verify your account.'
			},
			metadata: {
				attempts: job.getAttempts(),
				email: createdUser.email,
				status: createdUser.status
			}
		}
	}
}
