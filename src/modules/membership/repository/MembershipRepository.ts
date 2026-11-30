import { NotFoundError } from '@/errors'
import { Prisma } from '@/generated/prisma/client'
import { DatabaseClientsMap } from '@/infrastructure/databaseManager'
import { Permission } from '@/modules/permission/entities/Permission'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import {
	NormalizedPaginationInput,
	PaginatedResponse
} from '@/types/pagination'
import { buildPaginationMeta } from '@/utils/pagination'
import { Logger } from 'pino'
import {
	Membership,
	MembershipCreateInput,
	MembershipUpdateInput,
	MembershipModule
} from '../entities/Membership'
import { MembershipFilters } from '../entities/MembershipFilters'
import { MembershipRepositoryInterface } from '../entities/MembershipRepositoryInterface'

const membershipInclude = {
	organization: {
		select: { id: true, name: true, timezone: true, scope: true }
	},
	role: {
		select: { id: true, name: true, label: true, scope: true }
	},
	modules: {
		where: { deletedAt: null },
		include: {
			module: {
				select: { key: true, active: true, deletedAt: true }
			}
		}
	}
} as const

export class MembershipRepository implements MembershipRepositoryInterface {
	static name = 'membership' as const
	static provider: keyof DatabaseClientsMap = 'postgres'
	private readonly logger: Logger

	constructor(
		private readonly db: DatabaseClientsMap['postgres'],
		private readonly container: DependencyContainer
	) {
		this.db = db
		this.logger = container.logger

		this.logger.debug(`Repository initialized: ${MembershipRepository.name}`)
	}

	private mapToEntity(member: {
		id: string
		organization: { id: string; name: string; timezone: string; scope: string }
		role: { id: string; name: string; label: string; scope: string }
		status: string
		isOwner: boolean
		config: unknown
		invitedAt: Date | null
		joinedAt: Date | null
		createdAt: Date
		updatedAt: Date
		deletedAt: Date | null
		modules?: Array<{
			id: string
			enabled: boolean
			config: unknown
			deletedAt: Date | null
			module: {
				key: string
				active: boolean
				deletedAt: Date | null
			}
		}>
	}): Membership {
		return {
			id: member.id,
			organization: {
				id: member.organization.id,
				name: member.organization.name,
				timezone: member.organization.timezone,
				scope: member.organization.scope as 'TENANT' | 'SYSTEM'
			},
			role: {
				id: member.role.id,
				name: member.role.name,
				label: member.role.label,
				scope: member.role.scope as 'TENANT' | 'SYSTEM'
			},
			status: member.status,
			isOwner: member.isOwner,
			config: member.config as Record<string, unknown>,
			modules: member.modules?.map(item => ({
				id: item.id,
				enabled: item.enabled,
				config: item.config as Record<string, unknown>,
				deletedAt: item.deletedAt,
				module: item.module
			})),
			invitedAt: member.invitedAt,
			joinedAt: member.joinedAt,
			createdAt: member.createdAt,
			updatedAt: member.updatedAt,
			deletedAt: member.deletedAt
		}
	}

	async findAll(organizationId?: string): Promise<Membership[]> {
		const members = await this.db.membership.findMany({
			where: {
				...(organizationId ? { organizationId } : {}),
				deletedAt: null
			},
			include: membershipInclude
		})
		return members.map(m => this.mapToEntity(m))
	}

	async findMany(
		filters: MembershipFilters,
		pagination: NormalizedPaginationInput
	): Promise<PaginatedResponse<Membership>> {
		const where: Prisma.MembershipWhereInput = { deletedAt: null }
		if (filters.organizationId) where.organizationId = filters.organizationId
		if (filters.userId) where.userId = filters.userId
		if (filters.roleId) where.roleId = filters.roleId
		if (filters.status) where.status = filters.status

		const totalItems = await this.db.membership.count({ where })
		const records = await this.db.membership.findMany({
			where,
			skip: pagination.skip,
			take: pagination.limit,
			orderBy: { [pagination.sortBy]: pagination.sortOrder },
			include: membershipInclude
		})

		return {
			items: records.map(m => this.mapToEntity(m)),
			pagination: buildPaginationMeta(
				totalItems,
				pagination.page,
				pagination.limit
			)
		}
	}

	async create(data: MembershipCreateInput): Promise<Membership> {
		const membership = await this.db.membership.create({
			data: {
				...data,
				user: {
					connect: {
						id: data.userId
					}
				},
				organization: {
					connect: {
						id: data.organizationId
					}
				},
				role: {
					connect: {
						id: data.roleId
					}
				},
				config:
					data.config !== undefined
						? (data.config as Prisma.InputJsonValue)
						: undefined
			} as Prisma.MembershipCreateInput
		})

		return membership as unknown as Membership
	}

	async update(
		id: string,
		data: MembershipUpdateInput,
		organizationId?: string
	): Promise<Membership> {
		const whereClause: Prisma.MembershipWhereUniqueInput = { id }
		if (organizationId) {
			whereClause.organizationId = organizationId
		}

		const { roleId, ...rest } = data
		const updateData: Prisma.MembershipUpdateInput = {
			...rest,
			...(roleId ? { role: { connect: { id: roleId } } } : {}),
			config:
				rest.config !== undefined
					? (rest.config as Prisma.InputJsonValue)
					: undefined
		}

		const member = await this.db.membership.update({
			where: whereClause,
			data: updateData,
			include: membershipInclude
		})
		return this.mapToEntity(member)
	}

	async delete(id: string, organizationId?: string): Promise<boolean> {
		const whereClause: Prisma.MembershipWhereUniqueInput = { id }
		if (organizationId) {
			whereClause.organizationId = organizationId
		}

		await this.db.membership.update({
			where: whereClause,
			data: { deletedAt: new Date() },
			select: { id: true }
		})
		return true
	}

	/**
	 * Finds a membership by its ID.
	 */
	async findById(id: string): Promise<Membership | null> {
		const member = await this.db.membership.findFirst({
			where: {
				id,
				deletedAt: null,
				status: 'active', // Ensure the membership is active
				user: { deletedAt: null, status: 'active' } // Ensure the user is active
			},
			include: membershipInclude
		})
		if (!member) return null
		return this.mapToEntity(member)
	}

	/**
	 * Finds all memberships for a user.
	 */
	async findAllByUser(userId: string): Promise<Membership[]> {
		const members = await this.db.membership.findMany({
			where: { userId, deletedAt: null },
			include: membershipInclude
		})
		return members.map(m => this.mapToEntity(m))
	}

	async activateModule(
		memberId: string,
		moduleId: string
	): Promise<MembershipModule> {
		const record = await this.db.membershipModule.upsert({
			where: {
				memberId_moduleId: { memberId, moduleId }
			},
			update: { enabled: true, deletedAt: null },
			create: { memberId, moduleId, enabled: true },
			include: {
				module: {
					select: { key: true, active: true, deletedAt: true }
				}
			}
		})
		return {
			id: record.id,
			enabled: record.enabled,
			config: record.config as Record<string, unknown>,
			deletedAt: record.deletedAt,
			module: record.module
		}
	}

	async deactivateModule(memberId: string, moduleId: string): Promise<boolean> {
		const record = await this.db.membershipModule.findFirst({
			where: { memberId, moduleId, deletedAt: null }
		})
		if (!record) {
			throw new NotFoundError('Membership module activation not found')
		}
		await this.db.membershipModule.update({
			where: { id: record.id },
			data: { enabled: false, deletedAt: new Date() }
		})
		return true
	}

	async getPermissions(id: string): Promise<Record<string, Permission>> {
		const member = await this.db.membership.findFirst({
			where: {
				id,
				deletedAt: null,
				status: 'active' // Ensure the membership is active
			},
			include: {
				permissions: {
					where: { deletedAt: null },
					include: { permission: true }
				},
				role: {
					include: {
						permissions: {
							where: { deletedAt: null },
							include: { permission: true }
						}
					}
				}
			}
		})
		if (!member) {
			throw new NotFoundError('Membership not found or inactive')
		}

		const rolePermissions = member.role.permissions.reduce(
			(acc, curr) => {
				if (!curr.permission.active || curr.permission.deletedAt) return acc
				const permission = this.container.utils.deepMerge(curr.permission, {
					config: curr.config
				}) as unknown as Permission
				return (acc = { ...acc, [curr.permission.key]: permission })
			},

			<Record<string, Permission>>{}
		)

		const resolvedPermissions = member.permissions.reduce(
			(acc, curr) => {
				const key = curr.permission.key

				if (curr.disabled) {
					delete acc[key]
					return acc
				}

				if (!curr.permission.active || curr.permission.deletedAt) return acc

				const permission = this.container.utils.deepMerge(curr.permission, {
					config: curr.config
				}) as unknown as Permission

				acc[key] = permission
				return acc
			},
			{ ...rolePermissions }
		)

		return resolvedPermissions
	}
}
