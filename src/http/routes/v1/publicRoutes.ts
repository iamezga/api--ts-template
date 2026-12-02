import { rateLimiterMiddleware } from '@/http/middlewares/rateLimiterMiddleware'
import { Router } from 'express'
import { userPublicRoutes } from './user'
import { billingPublicRoutes } from './billing'

const router = Router()

router.use(
	'/user',
	rateLimiterMiddleware(100, 900), // 100 requests per 15 minutes
	userPublicRoutes
)
router.use('/billing', billingPublicRoutes)

export { router as publicRoutes }
