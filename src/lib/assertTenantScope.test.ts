import { ForbiddenError } from '@/errors'
import { JobInterface } from '@/types/job/JobInterface'
import { assertTenantScope } from './assertTenantScope'

type MembershipStub = {
	scope: 'TENANT' | 'SYSTEM'
	orgId: string
}

const makeJob = (membership: MembershipStub | null): JobInterface =>
	({
		getUser: () => ({
			id: 'user-id',
			membership: membership
				? {
						id: 'mem-id',
						organization: { id: membership.orgId },
						role: {
							id: 'role-id',
							name: 'role',
							label: 'Role',
							scope: membership.scope
						},
						permissions: {}
					}
				: undefined
		})
	}) as unknown as JobInterface

describe('assertTenantScope', () => {
	it('passes when TENANT user targets their own organization', () => {
		const job = makeJob({ scope: 'TENANT', orgId: 'org-123' })
		expect(() => assertTenantScope(job, 'org-123')).not.toThrow()
	})

	it('throws ForbiddenError when TENANT user targets a different organization', () => {
		const job = makeJob({ scope: 'TENANT', orgId: 'org-123' })
		expect(() => assertTenantScope(job, 'org-456')).toThrow(ForbiddenError)
	})

	it('passes when SYSTEM user targets any organization', () => {
		const job = makeJob({ scope: 'SYSTEM', orgId: 'org-123' })
		expect(() => assertTenantScope(job, 'org-999')).not.toThrow()
	})

	it('throws ForbiddenError when user has no active membership', () => {
		const job = makeJob(null)
		expect(() => assertTenantScope(job, 'org-123')).toThrow(ForbiddenError)
	})
})
