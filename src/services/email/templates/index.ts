import { EmailTemplate } from '@/types/services'
import { passwordResetConfirmationEmailTemplate } from './passwordResetConfirmationTemplate'
import { passwordResetEmailTemplate } from './passwordResetTemplate'
import { userWelcomeActiveEmailTemplate } from './userWelcomeActiveTemplate'
import { userWelcomeEmailTemplate } from './userWelcomeTemplate'
import { welcomeEmailTemplate } from './welcomeTemplate'

export const defaultEmailTemplates: EmailTemplate[] = [
	welcomeEmailTemplate,
	userWelcomeEmailTemplate,
	userWelcomeActiveEmailTemplate,
	passwordResetEmailTemplate,
	passwordResetConfirmationEmailTemplate
]

export {
	passwordResetConfirmationEmailTemplate,
	passwordResetEmailTemplate,
	userWelcomeActiveEmailTemplate,
	userWelcomeEmailTemplate,
	welcomeEmailTemplate
}
