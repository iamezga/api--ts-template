import { NotFoundError } from '@/errors'
import { config } from '@/services/config'
import { apiReference } from '@scalar/express-api-reference'
import { Express } from 'express'
import { buildOpenApiDocument } from '../openapi/openApiSpec'
import { v1 } from './v1'

/**
 * Mounts all API routes on the Express app: versioned routers under `/api/v1`,
 * the OpenAPI document and interactive docs (non-production only), and a
 * `NotFoundError` fallback for unmatched routes.
 *
 * @param app - Express application instance.
 */
export const initRoutes = (app: Express) => {
	if (config.get('env') !== 'production') {
		const openApiDocument = buildOpenApiDocument()
		app.get('/api/v1/openapi.json', (_req, res) => {
			res.json(openApiDocument)
		})
		// Scalar renders via an inline module script + CDN bundle; helmet's
		// default CSP would block both. Dev-only route, so drop the header.
		app.use('/docs', (_req, res, next) => {
			res.removeHeader('Content-Security-Policy')
			next()
		})
		app.use(
			'/docs',
			apiReference({
				url: '/api/v1/openapi.json',
				pageTitle: `${config.get('appName')} API Reference`,
				persistAuth: true,
				authentication: {
					preferredSecurityScheme: 'bearerAuth'
				},
				// NOTE: hook functions are serialized verbatim into the page, so they
				// must be self-contained (no imports/closures).
				onResponseReceived: async ({
					response,
					request
				}: {
					response: Response
					request: Request
				}) => {
					try {
						if (
							response.status === 200 &&
							request.url.includes('/auth/login')
						) {
							const body = (await response.clone().json()) as {
								data?: { token?: unknown }
							}
							const token = body?.data?.token
							if (typeof token === 'string' && token) {
								localStorage.setItem('api-docs-token', token)
							}
						}
					} catch {
						// ignore malformed responses
					}
				},
				onRequestBuilt: ({ request }: { request: Request }) => {
					try {
						const token = localStorage.getItem('api-docs-token')
						if (
							token &&
							request.url.includes('/api/') &&
							!request.headers.get('Authorization')
						) {
							request.headers.set('Authorization', `Bearer ${token}`)
						}
					} catch {
						// localStorage unavailable
					}
				}
			})
		)
	}

	app.use('/api/v1', v1)

	app.use((_req, _res) => {
		throw new NotFoundError('Route not found')
	})
}
