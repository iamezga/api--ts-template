// Initializes the Sentry SDK; must run before any other module import.
require('@/services/sentry')
import { config } from '@/services/config'
import * as Sentry from '@sentry/node'
import cors from 'cors'
import express, { Request } from 'express'
import helmetBase from 'helmet'
import { errorMiddleware } from './middlewares/errorMiddleware'
import { requestDataMiddleware } from './middlewares/requestDataMiddleware'
import { healthHandler } from './routes/health'
import { initRoutes } from './routes'

const app = express()
app.set('trust proxy', true)

app.use(
	helmetBase({
		crossOriginResourcePolicy: false
	})
)
app.use(cors({ origin: config.get('express.corsOrigin') }))
app.use(
	express.json({
		limit: config.get('express.requestBodySize'),
		verify: (req: Request, _res, buf) => {
			req.rawBody = buf
		}
	})
)
app.use(
	express.urlencoded({
		extended: true,
		limit: config.get('express.requestBodySize')
	})
)
app.use(requestDataMiddleware())

app.get('/health', healthHandler)

initRoutes(app)

app.use(errorMiddleware)
if (config.get('sentry.dsn')) {
	Sentry.setupExpressErrorHandler(app)
}

export { app }
