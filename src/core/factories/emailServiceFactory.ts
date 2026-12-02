import { Config } from '@/services/config'
import { EmailService } from '@/services/email/EmailService'
import { InMemoryEmailTemplateRegistry } from '@/services/email/EmailTemplateRegistry'
import { LogEmailProvider } from '@/services/email/providers/LogEmailProvider'
import {
	NodemailerConfig,
	NodemailerProvider
} from '@/services/email/providers/NodemailerProvider'
import { defaultEmailTemplates } from '@/services/email/templates'
import { Logger } from 'pino'

/**
 * Builds an {@link EmailService} from application config: selects the email
 * provider (`nodemailer` or `log`), registers the default templates and
 * returns a fully wired service instance.
 * @param config The application configuration object.
 * @param logger The logger instance to use for the email service.
 * @returns A fully configured {@link EmailService} instance.
 */
export const buildEmailService = (
	config: Config,
	logger: Logger
): EmailService => {
	const emailConfig = config.get('email')
	const baseLogger = logger.child({ service: 'email' })

	const provider =
		emailConfig.provider === 'nodemailer'
			? new NodemailerProvider(
					{
						host: emailConfig.nodemailer.host,
						port: emailConfig.nodemailer.port,
						secure: emailConfig.nodemailer.secure,
						auth: {
							user: emailConfig.nodemailer.auth.user,
							pass: emailConfig.nodemailer.auth.pass
						},
						from: emailConfig.nodemailer.from
					} as NodemailerConfig,
					baseLogger.child({ provider: 'nodemailer' })
				)
			: new LogEmailProvider(baseLogger.child({ provider: 'log' }))

	const registry = new InMemoryEmailTemplateRegistry()
	defaultEmailTemplates.forEach(template => registry.register(template))

	return new EmailService(provider, baseLogger, registry)
}
