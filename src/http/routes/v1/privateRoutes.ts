import { authLoggerMiddleware } from '@/http/middlewares/authLoggerMiddleware'
import { authMiddleware } from '@/http/middlewares/authMiddleware'
import { rateLimiterMiddleware } from '@/http/middlewares/rateLimiterMiddleware'
import { Router } from 'express'
import { auditPrivateRoutes } from './audit'
import { billingPrivateRoutes } from './billing'
import { authPrivateRoutes } from './auth'
import { membershipPrivateRoutes } from './membership'
import { modulePrivateRoutes } from './module'
import { organizationPrivateRoutes } from './organization'
import { permissionPrivateRoutes } from './permission'
import { rolePrivateRoutes } from './role'
import { taskPrivateRoutes } from './task'
import { userPrivateRoutes } from './user'

const router = Router()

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
router.use('/task', taskPrivateRoutes)
router.use('/audit', auditPrivateRoutes)
router.use('/billing', billingPrivateRoutes)

export { router as privateRoutes }
