import { EmailTemplate } from '@/types/services'

export const userInviteEmailTemplate: EmailTemplate = {
	id: 'user-invite',
	name: 'User Invite Email',
	subject: 'You are invited to join {{appName}}',
	html: `
		<h1>Welcome, {{name}}!</h1>
		<p>You have been invited to join {{appName}}.</p>
		<p><a href="{{acceptInviteUrl}}">Set your password and activate your account</a></p>
		<p>If you did not expect this invitation, you can ignore this email.</p>
	`,
	text:
		`Welcome, {{name}}!\n` +
		`You have been invited to join {{appName}}.\n` +
		`Set your password: {{acceptInviteUrl}}\n` +
		`If you did not expect this invitation, ignore this email.`,
	requiredVariables: ['name', 'appName', 'acceptInviteUrl'],
	category: 'onboarding',
	description: 'Invitation email for an invited user'
}
