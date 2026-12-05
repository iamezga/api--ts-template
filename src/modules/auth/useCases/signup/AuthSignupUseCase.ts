import { BadRequestError } from '@/errors'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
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
	 * Atomicity: `userRepo.create` is scoped to a PostgreSQL transaction, while
	 * `signUpVerificationTokenRepo.createToken` uses Redis and cannot participate
	 * in that transaction. Redis token failure uses a compensating PostgreSQL
	 * transaction to hard-delete the user; cross-store atomicity is not guaranteed.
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

		const createdUser =
			await this.container.services.transactionRunner.withTransaction(
				transaction => userRepo.create(newUserData, transaction)
			)

		const signUpVerificationTokenRepo = this.container.repositoryManager.get(
			'signUpVerificationToken'
		)

		// Compensating transaction: if token creation fails, hard-delete the user
		// so no orphan record is left in the database.
		try {
			await signUpVerificationTokenRepo.createToken(createdUser.id)
		} catch (tokenError) {
			job.logger.error(
				{ error: tokenError, userId: createdUser.id },
				`Verification token creation failed for ${createdUser.email}; rolling back user creation`
			)
			await this.container.services.transactionRunner
				.withTransaction(transaction =>
					userRepo.hardDelete(createdUser.id, transaction)
				)
				.catch(deleteErr => {
					job.logger.error(
						{ error: deleteErr, userId: createdUser.id },
						`Failed to rollback user creation for ${createdUser.email}`
					)
				})
			throw tokenError
		}

		await this.container.services.jobService.dispatchUseCase(
			'emails',
			STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
			job
		)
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
