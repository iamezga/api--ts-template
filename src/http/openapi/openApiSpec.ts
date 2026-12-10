import { StableUseCaseId } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { config } from '@/services/config'
import { ValidationSchema } from 'fastest-validator'
import {
	ruleToJsonSchema,
	validationSchemaToJsonSchema,
	validationSchemaToParameters
} from './fastestValidatorToOpenApi'

/**
 * @file openApiSpec.ts
 * @description Builds the OpenAPI 3.1 document served at `/api/v1/openapi.json`
 * and consumed by the Scalar API reference at `/docs`.
 *
 * Request/response payload schemas are NOT duplicated here: each operation
 * references a stable use-case ID and the descriptor's `data` validation schema
 * is converted to JSON Schema at runtime via `fastestValidatorToOpenApi`.
 * When a use case rule changes, the documentation updates automatically.
 */

type HttpMethod = 'get' | 'post' | 'patch' | 'delete'

export interface ApiOperation {
	method: HttpMethod
	/** Path relative to the `/api/v1` server (Express `:param` syntax). */
	path: string
	summary: string
	description?: string
	tags: string[]
	/** Stable semantic use-case ID used to infer the payload schema. */
	useCaseId: StableUseCaseId
	/** Whether the endpoint requires a Bearer JWT (private routes). */
	authenticated?: boolean
	/** Set to 'none' for non-GET endpoints that don't read a JSON body. */
	requestBody?: 'json' | 'none'
	/** API versions this operation is exposed in. Defaults to all versions. */
	versions?: string[]
}

export const OPERATIONS: ApiOperation[] = [
	// Auth (public)
	{
		method: 'post',
		path: '/auth/login',
		summary: 'Login',
		description:
			'Authenticates a user by email and password, creates a session, returns a short-lived JWT access token and sets an httpOnly refresh-token cookie.',
		tags: ['Auth'],
		useCaseId: 'auth.login'
	},
	{
		method: 'post',
		path: '/auth/refresh',
		summary: 'Refresh access token',
		description:
			'Exchanges the httpOnly `refresh_token` cookie for a new access JWT and rotates the refresh token. Reuse of a stale token revokes the session.',
		tags: ['Auth'],
		useCaseId: 'auth.refresh',
		requestBody: 'none'
	},
	{
		method: 'post',
		path: '/auth/signup',
		summary: 'Sign up',
		description: 'Registers a new user account.',
		tags: ['Auth'],
		useCaseId: 'auth.signup'
	},
	{
		method: 'post',
		path: '/auth/accept-invite',
		summary: 'Accept invite',
		description: 'Activates an invited user by setting a password.',
		tags: ['Auth'],
		useCaseId: 'auth.accept.invite'
	},
	{
		method: 'post',
		path: '/auth/verify-email',
		summary: 'Verify email',
		description: 'Verifies a user email address using a verification token.',
		tags: ['Auth'],
		useCaseId: 'auth.verify.email'
	},
	{
		method: 'post',
		path: '/auth/password-recovery/request',
		summary: 'Request password recovery',
		description: 'Sends a password recovery token to the user email.',
		tags: ['Auth'],
		useCaseId: 'auth.password.recovery.request'
	},
	{
		method: 'post',
		path: '/auth/password-recovery/verify',
		summary: 'Verify password recovery token',
		description: 'Validates a password recovery token.',
		tags: ['Auth'],
		useCaseId: 'auth.password.recovery.verify'
	},
	{
		method: 'post',
		path: '/auth/password-recovery/reset',
		summary: 'Reset password',
		description: 'Resets the user password using a recovery token.',
		tags: ['Auth'],
		useCaseId: 'auth.password.reset'
	},

	// Auth (private)
	{
		method: 'get',
		path: '/private/auth/me',
		summary: 'Get current user',
		description:
			'Returns the authenticated user profile and active membership.',
		tags: ['Auth'],
		useCaseId: 'auth.me',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/auth/logout',
		summary: 'Logout',
		description: 'Invalidates the current session.',
		tags: ['Auth'],
		useCaseId: 'auth.logout',
		authenticated: true,
		requestBody: 'none'
	},
	{
		method: 'post',
		path: '/private/auth/password/change',
		summary: 'Change password',
		description:
			'Changes the authenticated user password and revokes all user sessions.',
		tags: ['Auth'],
		useCaseId: 'auth.password.change',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/auth/sessions',
		summary: 'List sessions',
		description: 'Lists the authenticated user sessions.',
		tags: ['Auth'],
		useCaseId: 'auth.session.list',
		authenticated: true,
		requestBody: 'none'
	},
	{
		method: 'post',
		path: '/private/auth/sessions/revoke',
		summary: 'Revoke session',
		description: 'Revokes one session owned by the authenticated user.',
		tags: ['Auth'],
		useCaseId: 'auth.session.revoke',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/auth/sessions/revoke-others',
		summary: 'Revoke other sessions',
		description:
			'Revokes all sessions owned by the authenticated user except the current session.',
		tags: ['Auth'],
		useCaseId: 'auth.session.revoke.others',
		authenticated: true,
		requestBody: 'none'
	},

	// Users
	{
		method: 'get',
		path: '/private/user',
		summary: 'List users',
		description: 'Returns a paginated list of users.',
		tags: ['Users'],
		useCaseId: 'user.list',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/user',
		summary: 'Create user',
		description: 'Creates a new user.',
		tags: ['Users'],
		useCaseId: 'user.create',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/user/invite',
		summary: 'Invite user',
		description: 'Invites a user to set a password and activate their account.',
		tags: ['Users'],
		useCaseId: 'user.invite',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/user/:id/invite/resend',
		summary: 'Resend user invite',
		description: 'Rotates the invite token and resends the invitation email.',
		tags: ['Users'],
		useCaseId: 'user.invite.resend',
		authenticated: true,
		requestBody: 'none'
	},
	{
		method: 'post',
		path: '/private/user/:id/invite/revoke',
		summary: 'Revoke user invite',
		description:
			'Soft-deletes an invited user and invalidates their invite tokens.',
		tags: ['Users'],
		useCaseId: 'user.invite.revoke',
		authenticated: true,
		requestBody: 'none'
	},
	{
		method: 'get',
		path: '/private/user/:id',
		summary: 'Get user',
		description: 'Returns a user by ID.',
		tags: ['Users'],
		useCaseId: 'user.get',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/user/:id',
		summary: 'Update user',
		description: 'Updates a user by ID.',
		tags: ['Users'],
		useCaseId: 'user.update',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/user/:id',
		summary: 'Delete user',
		description: 'Deletes a user by ID.',
		tags: ['Users'],
		useCaseId: 'user.delete',
		authenticated: true,
		requestBody: 'none'
	},

	// Memberships
	{
		method: 'get',
		path: '/private/membership',
		summary: 'List memberships',
		description: 'Returns a paginated list of memberships.',
		tags: ['Memberships'],
		useCaseId: 'membership.list',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/membership',
		summary: 'Create membership',
		description: 'Connects a user to an organization with a specific role.',
		tags: ['Memberships'],
		useCaseId: 'membership.create',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/membership/:id',
		summary: 'Get membership',
		description: 'Returns a membership by ID.',
		tags: ['Memberships'],
		useCaseId: 'membership.get',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/membership/select/:id',
		summary: 'Select membership',
		description: 'Sets the active membership for the current session.',
		tags: ['Memberships'],
		useCaseId: 'membership.select',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/membership/:id/module',
		summary: 'Activate membership module',
		description: 'Enables a module for a membership.',
		tags: ['Memberships'],
		useCaseId: 'membership.module.activate',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/membership/:id/module/:moduleId',
		summary: 'Deactivate membership module',
		description: 'Disables a module for a membership.',
		tags: ['Memberships'],
		useCaseId: 'membership.module.deactivate',
		authenticated: true,
		requestBody: 'none'
	},
	// Billing
	{
		method: 'get',
		path: '/billing/plans',
		summary: 'List billing plans',
		description: 'Returns available plans, their modules and limits.',
		tags: ['Billing'],
		useCaseId: 'billing.plans'
	},
	{
		method: 'post',
		path: '/billing/webhook',
		summary: 'Receive Stripe webhook',
		description: 'Validates and processes Stripe subscription events.',
		tags: ['Billing'],
		useCaseId: 'billing.webhook',
		requestBody: 'json'
	},
	{
		method: 'post',
		path: '/private/billing/checkout',
		summary: 'Create Stripe checkout session',
		description: 'Creates a Stripe Checkout subscription session.',
		tags: ['Billing'],
		useCaseId: 'billing.checkout',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/billing/portal',
		summary: 'Open Stripe customer portal',
		description: 'Creates a Stripe Customer Portal session.',
		tags: ['Billing'],
		useCaseId: 'billing.portal',
		authenticated: true,
		requestBody: 'none'
	},
	// Modules
	{
		method: 'get',
		path: '/private/module',
		summary: 'List modules',
		description: 'Returns a paginated list of modules.',
		tags: ['Modules'],
		useCaseId: 'module.list',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/module/:id',
		summary: 'Get module',
		description: 'Returns a module by ID.',
		tags: ['Modules'],
		useCaseId: 'module.get',
		authenticated: true
	},

	// Tasks
	{
		method: 'get',
		path: '/private/task',
		summary: 'List tasks',
		description:
			'Returns a paginated list of tasks for the active organization.',
		tags: ['Tasks'],
		useCaseId: 'task.list',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/task',
		summary: 'Create task',
		description: 'Creates a task in the active organization.',
		tags: ['Tasks'],
		useCaseId: 'task.create',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/task/:id',
		summary: 'Get task',
		description: 'Returns a task by ID for the active organization.',
		tags: ['Tasks'],
		useCaseId: 'task.get',
		authenticated: true,
		requestBody: 'none'
	},
	{
		method: 'patch',
		path: '/private/task/:id',
		summary: 'Update task',
		description: 'Updates a task in the active organization.',
		tags: ['Tasks'],
		useCaseId: 'task.update',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/task/:id',
		summary: 'Delete task',
		description: 'Soft-deletes a task in the active organization.',
		tags: ['Tasks'],
		useCaseId: 'task.delete',
		authenticated: true,
		requestBody: 'none'
	},

	// Organizations
	{
		method: 'get',
		path: '/private/organization',
		summary: 'List organizations',
		description: 'Returns a paginated list of organizations.',
		tags: ['Organizations'],
		useCaseId: 'organization.list',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/organization',
		summary: 'Create organization',
		description: 'Creates a new organization.',
		tags: ['Organizations'],
		useCaseId: 'organization.create',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/organization/:id',
		summary: 'Get organization',
		description: 'Returns an organization by ID.',
		tags: ['Organizations'],
		useCaseId: 'organization.get',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/organization/:id',
		summary: 'Update organization',
		description: 'Updates an organization by ID.',
		tags: ['Organizations'],
		useCaseId: 'organization.update',
		authenticated: true
	},
	// Roles
	{
		method: 'get',
		path: '/private/role',
		summary: 'List roles',
		description: 'Returns a paginated list of roles.',
		tags: ['Roles'],
		useCaseId: 'role.list',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/role',
		summary: 'Create role',
		description: 'Creates a new role within an organization.',
		tags: ['Roles'],
		useCaseId: 'role.create',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/role/:id',
		summary: 'Get role',
		description: 'Returns a role by ID.',
		tags: ['Roles'],
		useCaseId: 'role.get',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/role/:id',
		summary: 'Update role',
		description: 'Updates a role by ID.',
		tags: ['Roles'],
		useCaseId: 'role.update',
		authenticated: true
	},
	// Permissions
	{
		method: 'get',
		path: '/private/permission',
		summary: 'List permissions',
		tags: ['Permissions'],
		useCaseId: 'permission.list',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/permission',
		summary: 'Create permission',
		tags: ['Permissions'],
		useCaseId: 'permission.create',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/permission/:id',
		summary: 'Get permission',
		tags: ['Permissions'],
		useCaseId: 'permission.get',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/permission/:id',
		summary: 'Update permission',
		tags: ['Permissions'],
		useCaseId: 'permission.update',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/permission/:id',
		summary: 'Delete permission',
		tags: ['Permissions'],
		useCaseId: 'permission.delete',
		authenticated: true,
		requestBody: 'none'
	},
	// Audit
	{
		method: 'get',
		path: '/private/audit',
		summary: 'List audit events',
		description: 'Returns a filtered, paginated list of audit events.',
		tags: ['Audit'],
		useCaseId: 'audit.list',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/audit/:id',
		summary: 'Get audit event',
		description: 'Returns an audit event by ID.',
		tags: ['Audit'],
		useCaseId: 'audit.get',
		authenticated: true
	}
]

type JsonSchema = Record<string, unknown>

const API_RESPONSE_SCHEMA: JsonSchema = {
	type: 'object',
	properties: {
		jobId: { type: 'string' },
		data: {},
		metadata: {
			type: 'object',
			properties: {
				attempts: { type: 'integer' },
				message: { type: 'string' }
			}
		}
	},
	required: ['jobId', 'data', 'metadata']
}

const API_ERROR_SCHEMA: JsonSchema = {
	type: 'object',
	properties: {
		status: { type: 'string', example: 'error' },
		code: { type: 'integer', example: 400 },
		name: { type: 'string' },
		message: { type: 'string' },
		errorId: { type: 'string' },
		errors: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					field: { type: 'string' },
					message: { type: 'string' },
					type: { type: 'string' }
				}
			}
		}
	}
}

const errorResponse = (_code: number, description: string) => ({
	description,
	content: {
		'application/json': {
			schema: { $ref: '#/components/schemas/ApiError' }
		}
	}
})

const extractPathParams = (path: string): string[] =>
	[...path.matchAll(/:([A-Za-z_]\w*)/g)].map(match => match[1])

const toOpenApiPath = (path: string): string =>
	path.replace(/:([A-Za-z_]\w*)/g, '{$1}')

const pickDataFields = (
	dataSchema: ValidationSchema,
	excluded: string[]
): ValidationSchema => {
	return Object.fromEntries(
		Object.entries(dataSchema).filter(
			([field]) => !field.startsWith('$$') && !excluded.includes(field)
		)
	)
}

export const buildOperation = (
	operation: ApiOperation
): Record<string, unknown> => {
	const pathParams = extractPathParams(operation.path)
	const descriptor = applicationRegistry.getUseCase(operation.useCaseId)
	const dataSchema = descriptor.rules.data

	const parameters: Record<string, unknown>[] = pathParams.map(name => {
		const rule = dataSchema[name]
		return {
			name,
			in: 'path',
			required: true,
			schema: rule ? ruleToJsonSchema(rule) : { type: 'string' }
		}
	})

	const hasBody = operation.method !== 'get' && operation.requestBody !== 'none'
	const payloadSchema = pickDataFields(dataSchema, pathParams)

	if (!hasBody) {
		parameters.push(...validationSchemaToParameters(payloadSchema, 'query'))
	}

	const responses: Record<string, unknown> = {
		'200': {
			description: 'Successful response',
			content: {
				'application/json': {
					schema: { $ref: '#/components/schemas/ApiResponse' }
				}
			}
		},
		'400': errorResponse(400, 'Validation error')
	}
	if (operation.authenticated) {
		responses['401'] = errorResponse(401, 'Authentication failed')
		responses['403'] = errorResponse(403, 'Insufficient permissions')
	}

	const spec: Record<string, unknown> = {
		summary: operation.summary,
		tags: operation.tags,
		security: operation.authenticated ? [{ bearerAuth: [] }] : [],
		responses
	}
	if (operation.description) spec.description = operation.description
	if (parameters.length) spec.parameters = parameters
	if (hasBody) {
		const { schema } = validationSchemaToJsonSchema(payloadSchema)
		spec.requestBody = {
			required: true,
			content: { 'application/json': { schema } }
		}
	}

	return spec
}

/**
 * Builds the OpenAPI document for the given API version. Paths are relative
 * to the `/api/{version}` server.
 */
export const buildOpenApiDocument = (
	version: string = 'v1',
	operations: ApiOperation[] = OPERATIONS
): Record<string, unknown> => {
	const paths: Record<string, Record<string, unknown>> = {}

	for (const operation of operations) {
		if (operation.versions && !operation.versions.includes(version)) continue
		const path = toOpenApiPath(operation.path)
		paths[path] = paths[path] ?? {}
		paths[path][operation.method] = buildOperation(operation)
	}

	return {
		openapi: '3.1.0',
		info: {
			title: `${config.get('appName')} API`,
			version: '1.0.0',
			description:
				'API documentation generated from the use case validation rules. ' +
				'Only available outside production.'
		},
		servers: [{ url: `/api/${version}`, description: `API ${version}` }],
		paths,
		components: {
			securitySchemes: {
				bearerAuth: {
					type: 'http',
					scheme: 'bearer',
					bearerFormat: 'JWT',
					description:
						'JWT obtained from POST /auth/login. Send as `Authorization: Bearer <token>`.'
				}
			},
			schemas: {
				ApiResponse: API_RESPONSE_SCHEMA,
				ApiError: API_ERROR_SCHEMA
			}
		}
	}
}
