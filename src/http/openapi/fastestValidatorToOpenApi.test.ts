import { describe, expect, it } from 'vitest'
import {
	ruleToJsonSchema,
	validationSchemaToJsonSchema,
	validationSchemaToParameters
} from './fastestValidatorToOpenApi'

describe('ruleToJsonSchema', () => {
	it('maps a string rule with constraints', () => {
		const schema = ruleToJsonSchema({
			type: 'string',
			min: 2,
			max: 50,
			pattern: /^[a-z]+$/,
			trim: true
		})
		expect(schema).toMatchObject({
			type: 'string',
			minLength: 2,
			maxLength: 50,
			pattern: '^[a-z]+$'
		})
	})

	it('maps email and uuid formats', () => {
		expect(ruleToJsonSchema({ type: 'email' })).toMatchObject({
			type: 'string',
			format: 'email'
		})
		expect(ruleToJsonSchema({ type: 'uuid' })).toMatchObject({
			type: 'string',
			format: 'uuid'
		})
	})

	it('maps the password alias to a writeOnly string', () => {
		const schema = ruleToJsonSchema({ type: 'password' })
		expect(schema).toMatchObject({
			type: 'string',
			writeOnly: true,
			minLength: 12,
			maxLength: 128
		})
	})

	it('maps number rules with integer and min/max', () => {
		expect(
			ruleToJsonSchema({ type: 'number', integer: true, min: 1, max: 100 })
		).toMatchObject({
			type: 'integer',
			minimum: 1,
			maximum: 100
		})
	})

	it('maps enum rules', () => {
		const schema = ruleToJsonSchema({
			type: 'enum',
			values: ['asc', 'desc']
		})
		expect(schema).toMatchObject({
			type: 'string',
			enum: ['asc', 'desc']
		})
	})

	it('maps array rules with items', () => {
		const schema = ruleToJsonSchema({
			type: 'array',
			items: { type: 'string' }
		})
		expect(schema).toMatchObject({
			type: 'array',
			items: { type: 'string' }
		})
	})

	it('wraps nullable rules in anyOf', () => {
		const schema = ruleToJsonSchema({
			type: 'string',
			nullable: true
		})
		expect(schema.anyOf).toHaveLength(2)
		expect(schema.anyOf).toContainEqual({ type: 'null' })
	})

	it('maps union rules to anyOf', () => {
		const schema = ruleToJsonSchema([{ type: 'string' }, { type: 'number' }])
		expect(schema.anyOf).toHaveLength(2)
	})

	it('returns an empty schema for unknown custom types', () => {
		expect(ruleToJsonSchema({ type: 'compare' })).toEqual({})
	})
})

describe('validationSchemaToJsonSchema', () => {
	it('builds an object schema with required fields', () => {
		const { schema, required } = validationSchemaToJsonSchema({
			name: { type: 'string' },
			surname: { type: 'string', optional: true }
		})
		expect(schema.type).toBe('object')
		expect(schema.required).toEqual(['name'])
		expect(required).toEqual(['name'])
		// $$strict defaults to true at runtime -> extra props are rejected
		expect(schema.additionalProperties).toBe(false)
	})

	it('allows additional properties when $$strict is false', () => {
		const { schema } = validationSchemaToJsonSchema({
			$$strict: false,
			page: { type: 'number', optional: true }
		})
		expect(schema.additionalProperties).toBe(true)
	})

	it('skips $$ meta keys', () => {
		const { schema } = validationSchemaToJsonSchema({
			$$strict: false,
			page: { type: 'number', optional: true }
		})
		expect(schema.properties).not.toHaveProperty('$$strict')
	})
})

describe('validationSchemaToParameters', () => {
	it('marks optional fields as non-required query params', () => {
		const params = validationSchemaToParameters(
			{
				page: { type: 'number', optional: true },
				id: { type: 'string' }
			},
			'query'
		)
		expect(params).toHaveLength(2)
		expect(params[0]).toMatchObject({
			name: 'page',
			in: 'query',
			required: false
		})
		expect(params[1]).toMatchObject({ name: 'id', in: 'query', required: true })
	})

	it('always marks path params as required', () => {
		const params = validationSchemaToParameters(
			{ id: { type: 'string', optional: true } },
			'path'
		)
		expect(params[0]).toMatchObject({ in: 'path', required: true })
	})
})
