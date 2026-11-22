import { JobInterface } from '@/types/job/JobInterface'

/**
 * @interface AuthSignupJobInterface
 * @description Defines the specific structure of the Job for the AuthSignupUseCase.
 * It extends the base JobInterface to strongly type the expected input data for user signup.
 * This use case creates a standalone user without organizational context (no organization or role assignment).
 * The user can later create their own organization or be invited to existing ones.
 */
export interface AuthSignupJobInterface extends JobInterface {
	/**
	 * Overrides the generic getData method to return the specific input for user signup.
	 * @returns {AuthSignupInput} The user data required for signup.
	 */
	getData(): {
		name: string
		surname?: string | null
		email: string
		password: string
	}
}
