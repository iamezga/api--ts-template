import { EmailTemplate } from '@/types/services'

export const userWelcomeActiveEmailTemplate: EmailTemplate = {
	id: 'user-welcome-active',
	name: 'User Welcome Email (Active Account)',
	subject: 'Welcome to {{appName}}',
	html: `
		<h1>Welcome, {{name}}!</h1>
		<p>We are excited to have you at {{appName}}.</p>
		<p>Your account is active and ready to use.</p>
		<p>If you have any questions, just reply to this email and we'll be happy to help.</p>
	`,
	text:
		`Welcome, {{name}}!\n` +
		`We are excited to have you at {{appName}}.\n` +
		`Your account is active and ready to use.\n` +
		`If you have any questions, just reply to this email.`,
	requiredVariables: ['name', 'appName'],
	category: 'onboarding',
	description:
		'Welcome email for users created directly with an active account (no email verification needed)'
}
