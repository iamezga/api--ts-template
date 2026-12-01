import { config } from '@/services/config'
import logger from '@/services/logger'
import { validateConfig } from './core/configValidator'
import { validateUseCases } from './core/useCaseValidator'
import { applicationRegistry } from './modules/applicationManifest'
import { app } from './http/app'
import { infrastructureManager } from './infrastructure'

const shutdown = async (signal: string) => {
	logger.info(`${signal} signal received. Shutting down gracefully.`)
	await infrastructureManager.shutdown()
	process.exit(1)
}

;(async () => {
	try {
		// Validate implementation of private use cases before starting the application
		validateUseCases()
		logger.info(
			applicationRegistry.getWiringReport(),
			'Application registry wiring validated'
		)
		// Validate configuration before starting the application
		validateConfig()
		// Connect and initialize all services
		await infrastructureManager.initialize()

		// Run server
		app.listen(config.get('port') || 5000, () =>
			logger.info(`Running on port ${config.get('port')}`)
		)

		// Process listeners for graceful shutdown
		process.on('SIGTERM', () => shutdown('SIGTERM'))
		process.on('SIGINT', () => shutdown('SIGINT'))
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : String(error)
		logger.error(`Failed to start application: ${message}`)
		await infrastructureManager.shutdown()
		process.exit(1)
	}
})()
