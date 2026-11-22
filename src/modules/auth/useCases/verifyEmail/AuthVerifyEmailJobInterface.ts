import { JobInterface } from '@/types/job/JobInterface'

/**
 * @interface AuthVerifyEmailJobInterface
 * @description Defines the specific structure of the Job for the AuthVerifyEmailUseCase.
 * It extends the base JobInterface to strongly type the expected input data for email verification.
 * This use case validates the email verification token and activates the user account.
 */
export interface AuthVerifyEmailJobInterface extends JobInterface {
	/**
	 * Overrides the generic getData method to return the specific input for email verification.
	 * @returns {AuthVerifyEmailInput} The email and verification token.
	 */
	getData(): {
		token: string
	}
}
