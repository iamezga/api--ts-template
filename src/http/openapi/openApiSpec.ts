import { RuleKeys, rules } from '@/modules'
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
 * references a `*UseCaseRules` entry by name and the `data` validation schema
 * is converted to JSON Schema at runtime via `fastestValidatorToOpenApi`.
 * When a use case rule changes, the documentation updates automatically.
 */

type HttpMethod = 'get' | 'post' | 'patch' | 'delete'

interface ApiOperation {
	method: HttpMethod
	/** Path relative to the `/api/v1` server (Express `:param` syntax). */
	path: string
	summary: string
	description?: string
	tags: string[]
	/** Name of the `*UseCaseRules` export used to infer the payload schema. */
	rulesName?: RuleKeys
	/** Whether the endpoint requires a Bearer JWT (private routes). */
	authenticated?: boolean
	/** Set to 'none' for non-GET endpoints that don't read a JSON body. */
	requestBody?: 'json' | 'none'
}

const OPERATIONS: ApiOperation[] = [
	// Auth (public)
	{
		method: 'post',
		path: '/auth/login',
		summary: 'Login',
		description:
			'Authenticates a user by email and password, creates a session and returns a JWT token.',
		tags: ['Auth'],
		rulesName: 'authLoginUseCaseRules'
	},
	{
		method: 'post',
		path: '/auth/signup',
		summary: 'Sign up',
		description: 'Registers a new user account.',
		tags: ['Auth'],
		rulesName: 'authSignupUseCaseRules'
	},
	{
		method: 'post',
		path: '/auth/verify-email',
		summary: 'Verify email',
		description: 'Verifies a user email address using a verification token.',
		tags: ['Auth'],
		rulesName: 'authVerifyEmailUseCaseRules'
	},
	{
		method: 'post',
		path: '/auth/password-recovery/request',
		summary: 'Request password recovery',
		description: 'Sends a password recovery token to the user email.',
		tags: ['Auth'],
		rulesName: 'authPasswordRecoveryRequestUseCaseRules'
	},
	{
		method: 'post',
		path: '/auth/password-recovery/verify',
		summary: 'Verify password recovery token',
		description: 'Validates a password recovery token.',
		tags: ['Auth'],
		rulesName: 'authPasswordRecoveryVerifyUseCaseRules'
	},
	{
		method: 'post',
		path: '/auth/password-recovery/reset',
		summary: 'Reset password',
		description: 'Resets the user password using a recovery token.',
		tags: ['Auth'],
		rulesName: 'authPasswordResetUseCaseRules'
	},

	// Auth (private)
	{
		method: 'get',
		path: '/private/auth/me',
		summary: 'Get current user',
		description:
			'Returns the authenticated user profile and active membership.',
		tags: ['Auth'],
		rulesName: 'authMeUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/auth/logout',
		summary: 'Logout',
		description: 'Invalidates the current session.',
		tags: ['Auth'],
		rulesName: 'authLogoutUseCaseRules',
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
		rulesName: 'userListUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/user',
		summary: 'Create user',
		description: 'Creates a new user.',
		tags: ['Users'],
		rulesName: 'userCreateUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/user/:id',
		summary: 'Get user',
		description: 'Returns a user by ID.',
		tags: ['Users'],
		rulesName: 'userGetUseCaseRules',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/user/:id',
		summary: 'Update user',
		description: 'Updates a user by ID.',
		tags: ['Users'],
		rulesName: 'userUpdateUseCaseRules',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/user/:id',
		summary: 'Delete user',
		description: 'Deletes a user by ID.',
		tags: ['Users'],
		rulesName: 'userDeleteUseCaseRules',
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
		rulesName: 'membershipListUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/membership',
		summary: 'Create membership',
		description: 'Connects a user to an organization with a specific role.',
		tags: ['Memberships'],
		rulesName: 'membershipCreateUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/membership/:id',
		summary: 'Get membership',
		description: 'Returns a membership by ID.',
		tags: ['Memberships'],
		rulesName: 'membershipGetUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/membership/select/:id',
		summary: 'Select membership',
		description: 'Sets the active membership for the current session.',
		tags: ['Memberships'],
		rulesName: 'membershipSelectUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/membership/:id/module',
		summary: 'Activate membership module',
		description: 'Enables a module for a membership.',
		tags: ['Memberships'],
		rulesName: 'membershipModuleActivateUseCaseRules',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/membership/:id/module/:moduleId',
		summary: 'Deactivate membership module',
		description: 'Disables a module for a membership.',
		tags: ['Memberships'],
		rulesName: 'membershipModuleDeactivateUseCaseRules',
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
		rulesName: 'moduleListUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/module/:id',
		summary: 'Get module',
		description: 'Returns a module by ID.',
		tags: ['Modules'],
		rulesName: 'moduleGetUseCaseRules',
		authenticated: true
	},

	// Organizations
	{
		method: 'get',
		path: '/private/organization',
		summary: 'List organizations',
		description: 'Returns a paginated list of organizations.',
		tags: ['Organizations'],
		rulesName: 'organizationListUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/organization',
		summary: 'Create organization',
		description: 'Creates a new organization.',
		tags: ['Organizations'],
		rulesName: 'organizationCreateUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/organization/:id',
		summary: 'Get organization',
		description: 'Returns an organization by ID.',
		tags: ['Organizations'],
		rulesName: 'organizationGetUseCaseRules',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/organization/:id',
		summary: 'Update organization',
		description: 'Updates an organization by ID.',
		tags: ['Organizations'],
		rulesName: 'organizationUpdateUseCaseRules',
		authenticated: true
	},

	// Roles
	{
		method: 'get',
		path: '/private/role',
		summary: 'List roles',
		description: 'Returns a paginated list of roles.',
		tags: ['Roles'],
		rulesName: 'roleListUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/role',
		summary: 'Create role',
		description: 'Creates a new role within an organization.',
		tags: ['Roles'],
		rulesName: 'roleCreateUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/role/:id',
		summary: 'Get role',
		description: 'Returns a role by ID.',
		tags: ['Roles'],
		rulesName: 'roleGetUseCaseRules',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/role/:id',
		summary: 'Update role',
		description: 'Updates a role by ID.',
		tags: ['Roles'],
		rulesName: 'roleUpdateUseCaseRules',
		authenticated: true
	},

	// Permissions
	{
		method: 'get',
		path: '/private/permission',
		summary: 'List permissions',
		tags: ['Permissions'],
		rulesName: 'permissionListUseCaseRules',
		authenticated: true
	},
	{
		method: 'post',
		path: '/private/permission',
		summary: 'Create permission',
		tags: ['Permissions'],
		rulesName: 'permissionCreateUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/permission/:id',
		summary: 'Get permission',
		tags: ['Permissions'],
		rulesName: 'permissionGetUseCaseRules',
		authenticated: true
	},
	{
		method: 'patch',
		path: '/private/permission/:id',
		summary: 'Update permission',
		tags: ['Permissions'],
		rulesName: 'permissionUpdateUseCaseRules',
		authenticated: true
	},
	{
		method: 'delete',
		path: '/private/permission/:id',
		summary: 'Delete permission',
		tags: ['Permissions'],
		rulesName: 'permissionDeleteUseCaseRules',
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
		rulesName: 'auditListUseCaseRules',
		authenticated: true
	},
	{
		method: 'get',
		path: '/private/audit/:id',
		summary: 'Get audit event',
		description: 'Returns an audit event by ID.',
		tags: ['Audit'],
		rulesName: 'auditGetUseCaseRules',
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
	dataSchema: ValidationSchema | undefined,
	excluded: string[]
): ValidationSchema => {
	if (!dataSchema) return {}
	return Object.fromEntries(
		Object.entries(dataSchema).filter(
			([field]) => !field.startsWith('$$') && !excluded.includes(field)
		)
	)
}

const buildOperation = (operation: ApiOperation): Record<string, unknown> => {
	const pathParams = extractPathParams(operation.path)
	const dataSchema = operation.rulesName
		? rules[operation.rulesName]?.data
		: undefined

	const parameters: Record<string, unknown>[] = pathParams.map(name => {
		const rule = dataSchema?.[name]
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
 * Builds the OpenAPI document. Paths are relative to the `/api/v1` server.
 */
export const buildOpenApiDocument = (): Record<string, unknown> => {
	const paths: Record<string, Record<string, unknown>> = {}

	for (const operation of OPERATIONS) {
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
		servers: [{ url: '/api/v1', description: 'API v1' }],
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
