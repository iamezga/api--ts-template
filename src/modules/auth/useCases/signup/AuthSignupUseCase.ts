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
	 * @param {AuthSignupJobInterface} job - The Job object containing the signup data.
	 * @returns {Promise<UseCaseResponseInterface<{ message: string }>>} A promise that resolves to success message.
	 * @throws {Error} If the email is already in use or if email sending fails.
	 */
	public async run(
		job: AuthSignupJobInterface
	): Promise<UseCaseResponseInterface<{ message: string }>> {
		const { email, password, name, surname } = job.getData()

		const userRepo = this.container.repositoryManager.get('user')
		// Check if email is already in use globally
		const existingUser = await userRepo.findByEmail(email)
		if (existingUser) {
			job.logger.warn(`Signup failed: email ${email} already in use`)
			throw new Error('Email already in use')
		}

		// Hash password
		const passwordHash = await this.container.libs.argon2.hash(password)

		// Prepare user data with pending status and verification token in config
		const newUserData = {
			name,
			surname: surname || null,
			email,
			passwordHash,
			status: 'pending',
			config: {}
		}

		// Create user
		const createdUser = await userRepo.create(newUserData)

		job.logger.info(`User ${createdUser.email} signed up successfully.`)

		// create verification token in the repository
		const signUpVerificationTokenRepo = this.container.repositoryManager.get(
			'signUpVerificationToken'
		)
		const verificationToken = await signUpVerificationTokenRepo.createToken(
			createdUser.id
		)

		// Dispatch the background job to send the welcome email
		await this.container.services.jobService.dispatchUseCase(
			'emails',
			'UserSendWelcomeEmailUseCase',
			job
		)
		// For now, we'll log the token (in production, this should be sent via email)
		job.logger.info(
			`Verification token for ${createdUser.email}: ${verificationToken}`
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
