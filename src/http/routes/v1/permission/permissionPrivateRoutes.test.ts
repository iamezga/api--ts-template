import express, { ErrorRequestHandler } from 'express'
import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/errors'
import { JobInterface } from '@/types/job/JobInterface'
import { permissionPrivateRoutes } from './permissionPrivateRoutes'

vi.mock('@/core/dependencyContainer', () => ({
	getContainer: () => ({})
}))

vi.mock('@/http/middlewares/useCaseMiddleware', () => ({
	useCaseMiddleware:
		(name: string) => (_req: express.Request, res: express.Response) => {
			res.json({ name, data: res.locals.job.getData() })
		}
}))

describe('permission private routes', () => {
	let server: Server
	let baseUrl: string
	const id = 'a36d4595-6d63-4bfc-a4e0-fd9cdb23766c'
	const otherId = 'c40806be-4874-4d8c-a039-2a438150c1f3'

	beforeAll(async () => {
		const app = express()
		app.use(express.json())
		app.use((req, res, next) => {
			let data: Record<string, unknown> = {}
			const key = req.header('x-permission')
			res.locals.job = {
				getData: () => structuredClone(data),
				setData: (value: Record<string, unknown>) => {
					data = { ...data, ...value }
				},
				setRecaptchaResponse: () => {},
				getUser: () => ({
					membership: {
						permissions: key ? { [key]: {} } : {},
						modules: req.header('x-module-disabled')
							? {}
							: { permissions: true }
					}
				})
			} as unknown as JobInterface
			next()
		})
		app.use('/permission', permissionPrivateRoutes)
		const errors: ErrorRequestHandler = (error, _req, res, _next) => {
			res
				.status(error instanceof AppError ? error.statusCode : 500)
				.json({ message: error.message })
		}
		app.use(errors)
		server = await new Promise<Server>(resolve => {
			const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
		})
		baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/permission`
	})

	afterAll(async () => {
		await new Promise<void>((resolve, reject) =>
			server.close(error => (error ? reject(error) : resolve()))
		)
	})

	it.each([
		['GET', '/', 'permission.list', 'PermissionListUseCase', undefined],
		[
			'POST',
			'/',
			'permission.create',
			'PermissionCreateUseCase',
			{ key: 'example.read', label: 'Read' }
		],
		['GET', `/${id}`, 'permission.get', 'PermissionGetUseCase', undefined],
		[
			'PATCH',
			`/${id}`,
			'permission.update',
			'PermissionUpdateUseCase',
			{ label: 'Updated' }
		],
		[
			'DELETE',
			`/${id}`,
			'permission.delete',
			'PermissionDeleteUseCase',
			undefined
		]
	])(
		'%s %s requires its matching permission',
		async (method, path, permission, name, body) => {
			const request = (key: string) =>
				fetch(`${baseUrl}${path}`, {
					method,
					headers: { 'x-permission': key, 'content-type': 'application/json' },
					body: body ? JSON.stringify(body) : undefined
				})
			expect((await request('unrelated.permission')).status).toBe(401)
			const response = await request(permission)
			expect(response.status).toBe(200)
			expect(await response.json()).toMatchObject({ name })
		}
	)

	it('rejects requests when the permissions module is not enabled', async () => {
		const response = await fetch(`${baseUrl}`, {
			headers: {
				'x-permission': 'permission.list',
				'x-module-disabled': 'true'
			}
		})
		expect(response.status).toBe(403)
	})

	it('converts and validates list filters and rejects invalid sorting', async () => {
		const headers = { 'x-permission': 'permission.list' }
		const response = await fetch(
			`${baseUrl}?page=2&limit=10&active=false&key=user`,
			{ headers }
		)
		expect(response.status).toBe(200)
		expect(await response.json()).toMatchObject({
			data: { page: 2, limit: 10, active: false, key: 'user' }
		})
		expect((await fetch(`${baseUrl}?sortBy=unknown`, { headers })).status).toBe(
			400
		)
		expect((await fetch(`${baseUrl}?active=invalid`, { headers })).status).toBe(
			400
		)
	})

	it('uses the URL id on update and rejects invalid identifiers', async () => {
		const response = await fetch(`${baseUrl}/${id}`, {
			method: 'PATCH',
			headers: {
				'x-permission': 'permission.update',
				'content-type': 'application/json'
			},
			body: JSON.stringify({ id: otherId, label: 'Updated' })
		})
		expect(response.status).toBe(200)
		expect(await response.json()).toMatchObject({
			data: { id, label: 'Updated' }
		})
		expect(
			(
				await fetch(`${baseUrl}/invalid`, {
					headers: { 'x-permission': 'permission.get' }
				})
			).status
		).toBe(400)
	})

	it('validates creation data and accepts SYSTEM scope and arbitrary config', async () => {
		const headers = {
			'x-permission': 'permission.create',
			'content-type': 'application/json'
		}
		const invalid = await fetch(baseUrl, {
			method: 'POST',
			headers,
			body: JSON.stringify({ key: '', label: 'X' })
		})
		expect(invalid.status).toBe(400)
		const valid = await fetch(baseUrl, {
			method: 'POST',
			headers,
			body: JSON.stringify({
				key: 'x',
				label: 'X',
				scope: 'SYSTEM',
				config: { custom: true }
			})
		})
		expect(valid.status).toBe(200)
		expect(await valid.json()).toMatchObject({
			data: { scope: 'SYSTEM', config: { custom: true } }
		})
	})
})
