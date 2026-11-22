import { BadRequestError } from '@/errors'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { AuthVerifyEmailJobInterface } from './AuthVerifyEmailJobInterface'

/**
 * @class AuthVerifyEmailUseCase
 * @description Handles email verification for user accounts.
 * Validates the verification token and activates the user account if the token is valid and not expired.
 * This use case is public (no permission required) since users need to verify their own email addresses.
 */
export class AuthVerifyEmailUseCase extends UseCase<AuthVerifyEmailJobInterface> {
	// No permission required for email verification
	static readonly permission: string | undefined = undefined

	constructor(container: DependencyContainer) {
		super(container)
	}

	/**
	 * No permission validation needed for email verification.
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
	 * Executes the business logic for email verification.
	 * Validates the verification token and activates the user account if valid.
	 * @param {AuthVerifyEmailJobInterface} job - The Job object containing the email and verification token.
	 * @returns {Promise<UseCaseResponseInterface<{ message: string }>>} A promise that resolves to success message.
	 * @throws {Error} If the user is not found, token is invalid, or token has expired.
	 */
	public async run(
		job: AuthVerifyEmailJobInterface
	): Promise<UseCaseResponseInterface<{ message: string }>> {
		const { token } = job.getData()

		// Verify Token
		const signupEmailVerificationRepository =
			this.container.repositoryManager.get('signUpVerificationToken')
		const userId =
			await signupEmailVerificationRepository.verifyAndGetUserId(token)
		if (!userId) {
			job.logger.warn(`Email verification failed: invalid token`)
			throw new BadRequestError('Invalid verification token')
		}

		// Find user by email
		const user = await this.container.repositoryManager
			.get('user')
			.findById(userId)
		if (!user) {
			job.logger.warn(`Email verification failed: user ${userId} not found`)
			throw new BadRequestError('User not found')
		}

		// Check if user is already active
		if (user.status === 'active') {
			job.logger.info(`User ${user.email} is already active`)
			return {
				data: {
					message: 'Email already verified. Account is already active.'
				},
				metadata: {
					attempts: job.getAttempts(),
					status: user.status
				}
			}
		}

		// Update user status to active and clear verification token
		const updatedUser = await this.container.repositoryManager
			.get('user')
			.update(user.id, {
				status: 'active',
				emailVerifiedAt: new Date()
			})

		job.logger.info(`User ${user.email} email verified successfully.`)

		return {
			data: {
				message: 'Email verified successfully. Account is now active.'
			},
			metadata: {
				attempts: job.getAttempts(),
				status: updatedUser.status
			}
		}
	}
}
