import { PrismaPg } from '@prisma/adapter-pg'
import { hash } from 'argon2' // Use argon2 for password hashing
import { config as dotenvConfig } from 'dotenv'
import {
	Module,
	Organization,
	OrganizationScope,
	Permission,
	PermissionScope,
	Prisma,
	PrismaClient,
	Role,
	RoleScope
} from '../src/generated/prisma/client'

dotenvConfig()

// Define an interface for the module data to ensure type safety
interface IModuleSeedData {
	key: string
	label: string
}

// Define an interface for the permission data to ensure type safety
interface IPermissionSeedData {
	key: string
	label: string
	description: string
	scope: PermissionScope
	moduleId?: string // Optional for GLOBAL scope permissions
	config?: Record<string, unknown>
	active: boolean
}

// Initialize the Prisma Client
const adapter = new PrismaPg({
	connectionString: process.env.POSTGRES_URL
})
const prisma = new PrismaClient({ adapter })

async function main(): Promise<void> {
	console.log('Starting database seeding...')

	// --- CREATE ORGANIZATIONS ---
	console.log('\n--- Creating Organizations ---')
	const systemOrganization: Organization =
		(await prisma.organization.findUnique({ where: { slug: 'system' } })) ??
		(await prisma.organization.create({
			data: {
				name: 'System Administration',
				slug: 'system',
				timezone: 'UTC',
				scope: OrganizationScope.SYSTEM
			}
		}))
	console.log(
		`System Organization created/updated: ${systemOrganization.name} (ID: ${systemOrganization.id})`
	)

	const tenantOrg1: Organization =
		(await prisma.organization.findUnique({ where: { slug: 'innovatech' } })) ??
		(await prisma.organization.create({
			data: {
				name: 'Innovatech Solutions',
				slug: 'innovatech',
				timezone: 'Europe/Madrid',
				scope: OrganizationScope.TENANT
			}
		}))
	const tenantOrg2: Organization =
		(await prisma.organization.findUnique({ where: { slug: 'quantum' } })) ??
		(await prisma.organization.create({
			data: {
				name: 'Quantum Dynamics',
				slug: 'quantum',
				timezone: 'America/New_York',
				scope: OrganizationScope.TENANT
			}
		}))
	console.log(
		`Tenant organizations created/updated: ${tenantOrg1.name}, ${tenantOrg2.name}`
	)

	// --- CREATE MODULES ---
	console.log('\n--- Creating Modules ---')
	const modulesData: IModuleSeedData[] = [
		{ key: 'core', label: 'Core' },
		{ key: 'users', label: 'User Management' },
		{ key: 'roles', label: 'Role Management' },
		{ key: 'permissions', label: 'Permission Management' },
		{ key: 'organizations', label: 'Organization Management' },
		{ key: 'memberships', label: 'Membership Management' },
		{ key: 'audit', label: 'Audit Log' },
		{ key: 'billing', label: 'Billing' },
		{ key: 'tasks', label: 'Task Management' }
	]

	const createdModules: Module[] = []
	for (const moduleData of modulesData) {
		const module: Module = await prisma.module.upsert({
			where: { key: moduleData.key },
			update: {
				label: moduleData.label,
				active: true,
				deletedAt: null
			},
			create: moduleData
		})
		createdModules.push(module)
		console.log(`Module created/updated: ${module.label} (Key: ${module.key})`)
	}

	const usersModule: Module | undefined = createdModules.find(
		m => m.key === 'users'
	)
	const rolesModule: Module | undefined = createdModules.find(
		m => m.key === 'roles'
	)
	const permissionsModule: Module | undefined = createdModules.find(
		m => m.key === 'permissions'
	)
	const organizationsModule: Module | undefined = createdModules.find(
		m => m.key === 'organizations'
	)
	const membershipsModule: Module | undefined = createdModules.find(
		m => m.key === 'memberships'
	)
	const auditModule: Module | undefined = createdModules.find(
		m => m.key === 'audit'
	)
	const billingModule: Module | undefined = createdModules.find(
		m => m.key === 'billing'
	)
	const coreModule: Module | undefined = createdModules.find(
		m => m.key === 'core'
	)
	const tasksModule: Module | undefined = createdModules.find(
		m => m.key === 'tasks'
	)

	await prisma.plan.upsert({
		where: { key: 'free' },
		update: {
			name: 'Free',
			modules: [
				'core',
				'users',
				'roles',
				'permissions',
				'organizations',
				'memberships',
				'audit',
				'billing',
				'tasks'
			],
			limits: {},
			rank: 0,
			active: true,
			deletedAt: null
		},
		create: {
			key: 'free',
			name: 'Free',
			modules: [
				'core',
				'users',
				'roles',
				'permissions',
				'organizations',
				'memberships',
				'audit',
				'billing',
				'tasks'
			],
			limits: {},
			rank: 0,
			active: true
		}
	})

	// --- CREATE PERMISSIONS ---
	console.log('\n--- Creating Permissions ---')
	const permissionsData: IPermissionSeedData[] = [
		// Global Permissions
		{
			key: 'auth.login',
			label: 'Login Authentication',
			description: 'Allows users to log into the system.',
			scope: PermissionScope.MODULE,
			moduleId: coreModule?.id,
			active: true,
			config: {
				conditions: {
					timezones: {
						enabled: false,
						values: ['Europe/Madrid']
					},
					// ^ Geographic restriction: user can only login from these timezones.
					// Use case: Compliance, security, prevent unauthorized location access.
					// Validation: Requires client to send X-Timezone header (e.g., 'Europe/Madrid').
					//   - Frontend: Intl.DateTimeFormat().resolvedOptions().timeZone
					//   - Header: axios.defaults.headers.common['X-Timezone'] = timezone
					// If enabled=true and X-Timezone header is missing, login will fail.
					// To allow travel: add user's current timezone to allowed values list.
					// NOTE: This validates WHERE user is (geographic), not WHEN (use accessTime for that).
					accessDays: {
						enabled: true,
						values: [
							'Monday',
							'Tuesday',
							'Wednesday',
							'Thursday',
							'Friday',
							'Saturday',
							'Sunday'
						]
					},
					accessTime: {
						enabled: true,
						options: {
							from: '09:00',
							to: '18:00'
						}
					}
					// ^ Time restriction: always evaluated in organization's timezone.
					// Example: User in London (20:00) trying to login when it's 21:00 in Madrid
					// will be rejected if accessTime.to is '18:00' (Madrid time).
				},
				maxSessionTime: 86400, // seconds (24 hours)
				maxInactivityTime: 86400, // seconds (24 hours)
				allowMultipleSessions: true
			}
		},
		{
			key: 'dashboard.read',
			label: 'View Dashboard',
			description:
				'Allows viewing the main application dashboard. Example permission demonstrating GLOBAL scope - endpoint not implemented in template.',
			scope: PermissionScope.MODULE,
			moduleId: coreModule?.id,
			active: true
		},

		// System-level Permissions
		{
			key: 'system.organization.create',
			label: 'Create New Organizations',
			description: 'Allows creating new tenant organizations in the system.',
			scope: PermissionScope.SYSTEM,
			active: true
		},
		{
			key: 'system.analytics.view',
			label: 'View Platform Analytics',
			description: 'Allows viewing aggregated, non-sensitive system analytics.',
			scope: PermissionScope.SYSTEM,
			active: true
		},
		{
			key: 'system.user.impersonate',
			label: 'Impersonate User',
			description:
				'Allows logging in as another user for support purposes. HIGHLY SENSITIVE.',
			scope: PermissionScope.SYSTEM,
			active: true
		},
		{
			key: 'user.create',
			label: 'Create Users',
			description: 'Allows creating new users in the system.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'user.invite',
			label: 'Invite Users',
			description:
				'Allows inviting users and managing their invitation lifecycle.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'user.read',
			label: 'View Users',
			description: 'Allows viewing the list and details of users.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'user.update',
			label: 'Update Users',
			description: 'Allows modifying information of existing users.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'user.delete',
			label: 'Delete Users',
			description: 'Allows soft-deleting users from the system.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'role.create',
			label: 'Create Roles',
			description: 'Allows creating new roles.',
			scope: PermissionScope.MODULE,
			moduleId: rolesModule?.id,
			active: true
		},
		{
			key: 'role.read',
			label: 'View Roles',
			description: 'Allows viewing the list and details of roles.',
			scope: PermissionScope.MODULE,
			moduleId: rolesModule?.id,
			active: true
		},
		{
			key: 'role.update',
			label: 'Update Roles',
			description: 'Allows modifying information of existing roles.',
			scope: PermissionScope.MODULE,
			moduleId: rolesModule?.id,
			active: true
		},
		{
			key: 'role.delete',
			label: 'Delete Roles',
			description: 'Allows soft-deleting roles from the system.',
			scope: PermissionScope.MODULE,
			moduleId: rolesModule?.id,
			active: true
		},
		{
			key: 'organization.read',
			label: 'View Organizations',
			description: 'Allows viewing organization details and settings.',
			scope: PermissionScope.MODULE,
			moduleId: organizationsModule?.id,
			active: true
		},
		{
			key: 'organization.update',
			label: 'Update Organization',
			description: 'Allows modifying organization settings and information.',
			scope: PermissionScope.MODULE,
			moduleId: organizationsModule?.id,
			active: true
		},
		{
			key: 'permission.get',
			label: 'Get Permission',
			description: 'Allows retrieving a permission by ID.',
			scope: PermissionScope.MODULE,
			moduleId: permissionsModule?.id,
			active: true
		},
		{
			key: 'permission.list',
			label: 'List Permissions',
			description: 'Allows listing permissions with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: permissionsModule?.id,
			active: true
		},
		{
			key: 'permission.create',
			label: 'Create Permission',
			description: 'Allows creating permissions in the global catalog.',
			scope: PermissionScope.MODULE,
			moduleId: permissionsModule?.id,
			active: true
		},
		{
			key: 'permission.update',
			label: 'Update Permission',
			description: 'Allows updating permissions in the global catalog.',
			scope: PermissionScope.MODULE,
			moduleId: permissionsModule?.id,
			active: true
		},
		{
			key: 'permission.delete',
			label: 'Delete Permission',
			description: 'Allows soft-deleting permissions from the global catalog.',
			scope: PermissionScope.MODULE,
			moduleId: permissionsModule?.id,
			active: true
		},
		{
			key: 'user.get',
			label: 'Get User',
			description: 'Allows retrieving a single user by ID.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'user.list',
			label: 'List Users',
			description: 'Allows listing users with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: usersModule?.id,
			active: true
		},
		{
			key: 'role.get',
			label: 'Get Role',
			description: 'Allows retrieving a single role by ID.',
			scope: PermissionScope.MODULE,
			moduleId: rolesModule?.id,
			active: true
		},
		{
			key: 'role.list',
			label: 'List Roles',
			description: 'Allows listing roles with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: rolesModule?.id,
			active: true
		},
		{
			key: 'organization.create',
			label: 'Create Organizations',
			description: 'Allows creating new tenant organizations.',
			scope: PermissionScope.SYSTEM,
			active: true
		},
		{
			key: 'organization.get',
			label: 'Get Organization',
			description: 'Allows retrieving a single organization by ID.',
			scope: PermissionScope.MODULE,
			moduleId: organizationsModule?.id,
			active: true
		},
		{
			key: 'organization.list',
			label: 'List Organizations',
			description: 'Allows listing organizations with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: organizationsModule?.id,
			active: true
		},
		{
			key: 'membership.create',
			label: 'Create Membership',
			description: 'Allows adding a user to an organization.',
			scope: PermissionScope.MODULE,
			moduleId: membershipsModule?.id,
			active: true
		},
		{
			key: 'membership.get',
			label: 'Get Membership',
			description: 'Allows retrieving a single membership by ID.',
			scope: PermissionScope.MODULE,
			moduleId: membershipsModule?.id,
			active: true
		},
		{
			key: 'membership.list',
			label: 'List Memberships',
			description: 'Allows listing memberships with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: membershipsModule?.id,
			active: true
		},
		{
			key: 'membership.select',
			label: 'Select Active Membership',
			description: 'Allows a user to switch their active organization context.',
			scope: PermissionScope.GLOBAL,
			active: true
		},
		{
			key: 'membership.update',
			label: 'Update Membership Modules',
			description:
				'Allows activating or deactivating modules for a membership.',
			scope: PermissionScope.MODULE,
			moduleId: membershipsModule?.id,
			active: true
		},
		{
			key: 'module.get',
			label: 'Get Module',
			description: 'Allows retrieving a module by ID.',
			scope: PermissionScope.MODULE,
			moduleId: coreModule?.id,
			active: true
		},
		{
			key: 'module.list',
			label: 'List Modules',
			description: 'Allows listing modules with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: coreModule?.id,
			active: true
		},
		{
			key: 'task.create',
			label: 'Create Tasks',
			description: 'Allows creating tasks within an organization.',
			scope: PermissionScope.MODULE,
			moduleId: tasksModule?.id,
			active: true
		},
		{
			key: 'task.list',
			label: 'List Tasks',
			description: 'Allows listing tasks within an organization.',
			scope: PermissionScope.MODULE,
			moduleId: tasksModule?.id,
			active: true
		},
		{
			key: 'task.update',
			label: 'Update Tasks',
			description: 'Allows updating tasks within an organization.',
			scope: PermissionScope.MODULE,
			moduleId: tasksModule?.id,
			active: true
		},
		{
			key: 'task.delete',
			label: 'Delete Tasks',
			description: 'Allows deleting tasks within an organization.',
			scope: PermissionScope.MODULE,
			moduleId: tasksModule?.id,
			active: true
		},
		{
			key: 'task.get',
			label: 'Get Tasks',
			description: 'Allows retrieving tasks within an organization.',
			scope: PermissionScope.MODULE,
			moduleId: tasksModule?.id,
			active: true
		},
		{
			key: 'billing.checkout',
			label: 'Create Billing Checkout',
			description: 'Allows creating a Stripe Checkout session.',
			scope: PermissionScope.MODULE,
			moduleId: billingModule?.id,
			active: true
		},
		{
			key: 'billing.portal',
			label: 'Open Billing Portal',
			description: 'Allows opening the Stripe Customer Portal.',
			scope: PermissionScope.MODULE,
			moduleId: billingModule?.id,
			active: true
		},
		{
			key: 'audit.get',
			label: 'Get Audit Entry',
			description: 'Allows retrieving a single audit log entry.',
			scope: PermissionScope.MODULE,
			moduleId: auditModule?.id,
			active: true
		},
		{
			key: 'audit.list',
			label: 'List Audit Entries',
			description:
				'Allows listing audit log entries with pagination and filters.',
			scope: PermissionScope.MODULE,
			moduleId: auditModule?.id,
			active: true
		}
	]

	const createdPermissions: Permission[] = []
	for (const permissionData of permissionsData) {
		const permission: Permission = await prisma.permission.upsert({
			where: { key: permissionData.key },
			update: {
				label: permissionData.label,
				description: permissionData.description,
				scope: permissionData.scope,
				moduleId: permissionData.moduleId,
				active: permissionData.active,
				config: (permissionData.config as Prisma.InputJsonValue) || {}
			},
			create: {
				...permissionData,
				moduleId: permissionData.moduleId || null,
				config: (permissionData.config as Prisma.InputJsonValue) || {}
			}
		})
		createdPermissions.push(permission)
		console.log(
			`Permission created/updated: ${permission.label} (Key: ${permission.key})`
		)
	}

	// Helper function to find a permission by its key
	const byKey = (k: string): Permission => {
		const perm = createdPermissions.find(p => p.key === k)
		if (!perm) {
			throw new Error(`Seeding Error: Permission with key '${k}' not found.`)
		}
		return perm
	}

	// --- CREATE ROLES ---
	console.log('\n--- Creating Roles ---')

	// System Role
	const superAdminRole = await prisma.role.upsert({
		where: {
			organizationId_name: {
				organizationId: systemOrganization.id,
				name: 'superAdmin'
			}
		},
		update: {},
		create: {
			organizationId: systemOrganization.id,
			name: 'superAdmin',
			label: 'Super Administrator',
			description: 'Has full control over the entire platform.',
			scope: RoleScope.SYSTEM
		}
	})
	console.log(`System Role created: ${superAdminRole.name}`)

	// Tenant Roles (provisioned for each tenant)
	const tenantRoles: Record<
		string,
		{ admin: Role; editor: Role; viewer: Role }
	> = {}
	for (const org of [tenantOrg1, tenantOrg2]) {
		const adminRole = await prisma.role.upsert({
			where: {
				organizationId_name: { organizationId: org.id, name: 'admin' }
			},
			update: {},
			create: {
				organizationId: org.id,
				name: 'admin',
				label: 'Administrator',
				description: 'Manages the organization, users, and roles.',
				scope: RoleScope.TENANT
			}
		})

		const editorRole = await prisma.role.upsert({
			where: {
				organizationId_name: { organizationId: org.id, name: 'editor' }
			},
			update: {},
			create: {
				organizationId: org.id,
				name: 'editor',
				label: 'Editor',
				description: 'Can create and manage content.',
				scope: RoleScope.TENANT
			}
		})

		const viewerRole = await prisma.role.upsert({
			where: {
				organizationId_name: { organizationId: org.id, name: 'viewer' }
			},
			update: {},
			create: {
				organizationId: org.id,
				name: 'viewer',
				label: 'Viewer',
				description: 'Has read-only access to content.',
				scope: RoleScope.TENANT
			}
		})

		tenantRoles[org.id] = {
			admin: adminRole,
			editor: editorRole,
			viewer: viewerRole
		}
		console.log(`Roles created for organization: ${org.name}`)
	}

	// --- ASSIGN PERMISSIONS TO ROLES ---
	console.log('\n--- Assigning Permissions to Roles ---')

	// Super Admin gets all permissions
	await prisma.rolePermission.createMany({
		data: createdPermissions.map(p => ({
			roleId: superAdminRole.id,
			permissionId: p.id
		})),
		skipDuplicates: true
	})
	console.log(`All permissions assigned to role: ${superAdminRole.name}`)

	// Assign permissions for tenant roles (example setup)
	const adminPermissions = [
		'auth.login',
		'dashboard.read',
		'user.create',
		'user.invite',
		'user.read',
		'user.get',
		'user.list',
		'user.update',
		'user.delete',
		'role.create',
		'role.read',
		'role.get',
		'role.list',
		'role.update',
		'role.delete',
		'billing.checkout',
		'billing.portal',
		'organization.get',
		'organization.list',
		'organization.update',
		'membership.create',
		'membership.get',
		'membership.list',
		'membership.select',
		'membership.update',
		'module.get',
		'module.list',
		'permission.get',
		'permission.list',
		'audit.get',
		'audit.list',
		'task.create',
		'task.list',
		'task.get',
		'task.update',
		'task.delete'
	]
	const editorPermissions = [
		'auth.login',
		'dashboard.read',
		'user.read',
		'user.get',
		'user.list',
		'membership.select',
		'task.list',
		'task.create',
		'task.get',
		'task.update'
	]
	const viewerPermissions = [
		'auth.login',
		'dashboard.read',
		'user.read',
		'user.get',
		'role.read',
		'role.get',
		'role.list',
		'membership.select',
		'task.list',
		'task.get'
	]

	for (const org of [tenantOrg1, tenantOrg2]) {
		const roles = tenantRoles[org.id]

		await prisma.rolePermission.createMany({
			data: adminPermissions.map(key => ({
				roleId: roles.admin.id,
				permissionId: byKey(key).id
			})),
			skipDuplicates: true
		})
		await prisma.rolePermission.createMany({
			data: editorPermissions.map(key => ({
				roleId: roles.editor.id,
				permissionId: byKey(key).id
			})),
			skipDuplicates: true
		})
		await prisma.rolePermission.createMany({
			data: viewerPermissions.map(key => ({
				roleId: roles.viewer.id,
				permissionId: byKey(key).id
			})),
			skipDuplicates: true
		})
		console.log(`Permissions assigned for roles in: ${org.name}`)
	}

	// --- APPLY PERMISSION CONFIG OVERRIDES (demonstrates config hierarchy) ---
	console.log('\n--- Applying Permission Config Overrides ---')

	// Demonstrate config hierarchy: Permission.config -> RolePermission.config -> UserPermission.config
	// Each level can override the previous one using deepMerge in the application layer

	for (const org of [tenantOrg1, tenantOrg2]) {
		const roles = tenantRoles[org.id]
		const authLoginPermission = byKey('auth.login')

		// Admin: Longer sessions (12 hours) and multiple sessions allowed
		await prisma.rolePermission.updateMany({
			where: {
				roleId: roles.admin.id,
				permissionId: authLoginPermission.id
			},
			data: {
				config: {
					maxSessionTime: 43200, // 12 hours (admins work longer shifts)
					allowMultipleSessions: true // admins can use multiple devices
					// conditions (accessDays, accessTime) inherited from Permission.config
				} as Prisma.InputJsonValue
			}
		})

		// Editor: Standard work hours only (9-18) and weekdays only
		await prisma.rolePermission.updateMany({
			where: {
				roleId: roles.editor.id,
				permissionId: authLoginPermission.id
			},
			data: {
				config: {
					conditions: {
						accessDays: {
							enabled: true,
							values: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
						},
						accessTime: {
							enabled: true,
							options: {
								from: '09:00',
								to: '18:00'
							}
						}
					},
					maxSessionTime: 28800, // 8 hours (standard work day)
					allowMultipleSessions: false // editors use single device
				} as Prisma.InputJsonValue
			}
		})

		// Viewer: Geographic restriction example (only from EU timezones)
		await prisma.rolePermission.updateMany({
			where: {
				roleId: roles.viewer.id,
				permissionId: authLoginPermission.id
			},
			data: {
				config: {
					conditions: {
						timezones: {
							enabled: true, // Enable geographic restriction for viewers
							values: [
								'Europe/Madrid',
								'Europe/London',
								'Europe/Paris',
								'Europe/Berlin'
							]
							// Viewers can only login from European timezones
							// Client must send: X-Timezone header with valid IANA timezone
						}
						// accessDays and accessTime inherited from Permission.config
					}
					// maxSessionTime and allowMultipleSessions inherited from Permission.config
				} as Prisma.InputJsonValue
			}
		})

		console.log(`Permission config overrides applied for: ${org.name}`)
	}

	// --- CREATE USERS & MEMBERSHIPS ---
	console.log('\n--- Creating Users & Memberships ---')
	const password = await hash('@Password12@')

	// System User
	const superAdminUser = await prisma.user.upsert({
		where: { email: 'superadmin@system.io' },
		update: { passwordHash: password, status: 'active' },
		create: {
			name: 'Super',
			surname: 'Admin',
			email: 'superadmin@system.io',
			passwordHash: password,
			status: 'active'
		}
	})
	await prisma.membership.upsert({
		where: {
			userId_organizationId: {
				userId: superAdminUser.id,
				organizationId: systemOrganization.id
			}
		},
		update: { roleId: superAdminRole.id, status: 'active', isOwner: true },
		create: {
			userId: superAdminUser.id,
			organizationId: systemOrganization.id,
			roleId: superAdminRole.id,
			status: 'active',
			isOwner: true,
			joinedAt: new Date()
		}
	})
	console.log(
		`System user and membership created: superadmin@system.io (Role: ${superAdminRole.name})`
	)

	// Tenant Users & Memberships
	for (const org of [tenantOrg1, tenantOrg2]) {
		const roles = tenantRoles[org.id]
		const orgSuffix = org.name.split(' ')[0].toLowerCase()

		// Admin
		const adminUser = await prisma.user.upsert({
			where: { email: `admin@${orgSuffix}.com` },
			update: { status: 'active' },
			create: {
				name: 'Org Admin',
				email: `admin@${orgSuffix}.com`,
				passwordHash: password,
				status: 'active',
				config:
					org.name === 'Tenant Organization 1'
						? {
								user: {
									preferences: {
										ui: {
											theme: 'dark',
											language: 'en',
											fontSize: 14,
											dateFormat: 'DD/MM/YYYY'
										},
										notifications: {
											email: true,
											push: true,
											desktop: false
										},
										dashboard: {
											layout: 'grid',
											widgets: ['analytics', 'users', 'activity']
										}
									}
								},
								admin: {
									limits: {
										maxStorageMB: 5000,
										maxUploadsPerDay: 100,
										maxApiCallsPerHour: 2000
									},
									features: {
										betaFeatures: true,
										exportData: true,
										apiAccess: true
									}
								}
							}
						: {}
			}
		})
		await prisma.membership.upsert({
			where: {
				userId_organizationId: {
					userId: adminUser.id,
					organizationId: org.id
				}
			},
			update: { roleId: roles.admin.id, status: 'active', isOwner: true },
			create: {
				userId: adminUser.id,
				organizationId: org.id,
				roleId: roles.admin.id,
				status: 'active',
				isOwner: true,
				joinedAt: new Date()
			}
		})
		console.log(
			`Admin user and membership created for ${org.name}: admin@${orgSuffix}.com (Role: ${roles.admin.name})`
		)

		// Editor
		const editorUser = await prisma.user.upsert({
			where: { email: `editor@${orgSuffix}.com` },
			update: { status: 'active' },
			create: {
				name: 'Org Editor',
				email: `editor@${orgSuffix}.com`,
				passwordHash: password,
				status: 'active',
				config:
					org.name === 'Tenant Organization 1'
						? {
								user: {
									preferences: {
										ui: {
											theme: 'light',
											language: 'es',
											fontSize: 16,
											dateFormat: 'MM/DD/YYYY'
										},
										notifications: {
											email: true,
											push: false,
											desktop: true
										},
										dashboard: {
											layout: 'list',
											widgets: ['tasks', 'calendar']
										}
									}
								},
								admin: {
									limits: {
										maxStorageMB: 1000,
										maxUploadsPerDay: 30,
										maxApiCallsPerHour: 500
									},
									features: {
										betaFeatures: false,
										exportData: true,
										apiAccess: false
									}
								}
							}
						: {}
			}
		})
		await prisma.membership.upsert({
			where: {
				userId_organizationId: {
					userId: editorUser.id,
					organizationId: org.id
				}
			},
			update: { roleId: roles.editor.id, status: 'active' },
			create: {
				userId: editorUser.id,
				organizationId: org.id,
				roleId: roles.editor.id,
				status: 'active',
				isOwner: false,
				joinedAt: new Date()
			}
		})
		console.log(
			`Editor user and membership created for ${org.name}: editor@${orgSuffix}.com (Role: ${roles.editor.name})`
		)

		// Viewer
		const viewerUser = await prisma.user.upsert({
			where: { email: `viewer@${orgSuffix}.com` },
			update: { status: 'active' },
			create: {
				name: 'Org Viewer',
				email: `viewer@${orgSuffix}.com`,
				passwordHash: password,
				status: 'active'
			}
		})
		await prisma.membership.upsert({
			where: {
				userId_organizationId: {
					userId: viewerUser.id,
					organizationId: org.id
				}
			},
			update: { roleId: roles.viewer.id, status: 'active' },
			create: {
				userId: viewerUser.id,
				organizationId: org.id,
				roleId: roles.viewer.id,
				status: 'active',
				isOwner: false,
				joinedAt: new Date()
			}
		})
		console.log(
			`Viewer user and membership created for ${org.name}: viewer@${orgSuffix}.com (Role: ${roles.viewer.name})`
		)
	}

	// Super Admin also belongs to the first tenant organization so multi-membership
	// flows (membership.select, permission switching) can be tested. isOwner stays
	// false so login auto-selection keeps the SYSTEM membership as default.
	await prisma.membership.upsert({
		where: {
			userId_organizationId: {
				userId: superAdminUser.id,
				organizationId: tenantOrg1.id
			}
		},
		update: {
			roleId: tenantRoles[tenantOrg1.id].admin.id,
			status: 'active'
		},
		create: {
			userId: superAdminUser.id,
			organizationId: tenantOrg1.id,
			roleId: tenantRoles[tenantOrg1.id].admin.id,
			status: 'active',
			isOwner: false,
			joinedAt: new Date()
		}
	})
	console.log(
		`Additional membership created for superadmin@system.io in ${tenantOrg1.name} (Role: ${tenantRoles[tenantOrg1.id].admin.name})`
	)

	// --- ENABLE MEMBERSHIP MODULES ---
	// A membership gets a MembershipModule row for every module that owns at
	// least one permission assigned to its role. moduleGuard reads these rows
	// to decide whether a route's module is enabled for the active membership.
	console.log('\n--- Enabling Membership Modules ---')
	const seededMemberships = await prisma.membership.findMany({
		where: { deletedAt: null },
		select: { id: true, roleId: true }
	})
	for (const membership of seededMemberships) {
		const rolePermissions = await prisma.rolePermission.findMany({
			where: {
				roleId: membership.roleId,
				deletedAt: null,
				permission: { active: true, deletedAt: null }
			},
			include: { permission: { include: { module: true } } }
		})
		const moduleIds = new Set(
			rolePermissions
				.map(rp => rp.permission.module)
				.filter(
					(module): module is Module =>
						!!module && module.active && !module.deletedAt
				)
				.map(module => module.id)
		)
		for (const moduleId of moduleIds) {
			await prisma.membershipModule.upsert({
				where: {
					memberId_moduleId: { memberId: membership.id, moduleId }
				},
				update: { enabled: true, deletedAt: null },
				create: { memberId: membership.id, moduleId, enabled: true }
			})
		}
		console.log(
			`Modules enabled for membership ${membership.id}: ${moduleIds.size}`
		)
	}

	console.log('Database seeding completed. ✅')
}

;(async () =>
	await main()
		.catch(async (e: Error) => {
			console.error(e)
			process.exit(1)
		})
		.finally(async () => {
			await prisma.$disconnect()
		}))()
