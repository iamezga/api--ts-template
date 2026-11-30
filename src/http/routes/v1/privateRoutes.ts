import { authLoggerMiddleware } from '@/http/middlewares/authLoggerMiddleware'
import { authMiddleware } from '@/http/middlewares/authMiddleware'
import { rateLimiterMiddleware } from '@/http/middlewares/rateLimiterMiddleware'
import { Router } from 'express'
import { authPrivateRoutes } from './auth'
import { auditPrivateRoutes } from './audit'
import { membershipPrivateRoutes } from './membership'
import { modulePrivateRoutes } from './module'
import { organizationPrivateRoutes } from './organization'
import { permissionPrivateRoutes } from './permission'
import { rolePrivateRoutes } from './role'
import { userPrivateRoutes } from './user'

const router = Router()

/**
 * @file privateRoutes.ts
 * @description Consolidates all private API routes for version 1.
 * These routes typically require authentication and authorization.
 */

// Apply the authentication middleware to all subsequent private routes.
// This middleware verifies the user's JWT and attaches their full entity to the Job context.
router.use(
	authMiddleware,
	authLoggerMiddleware,
	rateLimiterMiddleware(200, 900) // 200 requests per 15 minutes
)

router.use('/auth', authPrivateRoutes)
router.use('/user', userPrivateRoutes)
router.use('/membership', membershipPrivateRoutes)
router.use('/module', modulePrivateRoutes)
router.use('/organization', organizationPrivateRoutes)
router.use('/permission', permissionPrivateRoutes)
router.use('/role', rolePrivateRoutes)
router.use('/audit', auditPrivateRoutes)

export { router as privateRoutes }
