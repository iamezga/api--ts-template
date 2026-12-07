import { EmailTemplate } from '@/types/services'
import { passwordResetConfirmationEmailTemplate } from './passwordResetConfirmationTemplate'
import { passwordResetEmailTemplate } from './passwordResetTemplate'
import { userInviteEmailTemplate } from './userInviteTemplate'
import { userWelcomeActiveEmailTemplate } from './userWelcomeActiveTemplate'
import { userWelcomeEmailTemplate } from './userWelcomeTemplate'
import { welcomeEmailTemplate } from './welcomeTemplate'

export const defaultEmailTemplates: EmailTemplate[] = [
	welcomeEmailTemplate,
	userWelcomeEmailTemplate,
	userWelcomeActiveEmailTemplate,
	userInviteEmailTemplate,
	passwordResetEmailTemplate,
	passwordResetConfirmationEmailTemplate
]

export {
	passwordResetConfirmationEmailTemplate,
	passwordResetEmailTemplate,
	userInviteEmailTemplate,
	userWelcomeActiveEmailTemplate,
	userWelcomeEmailTemplate,
	welcomeEmailTemplate
}
