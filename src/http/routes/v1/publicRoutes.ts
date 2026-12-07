import {
	RATE_LIMITS,
	rateLimiterMiddleware
} from '@/http/middlewares/rateLimiterMiddleware'
import { Router } from 'express'
import { userPublicRoutes } from './user'
import { billingPublicRoutes } from './billing'

const router = Router()

router.use('/user', rateLimiterMiddleware(RATE_LIMITS.public), userPublicRoutes)
router.use('/billing', billingPublicRoutes)

export { router as publicRoutes }
