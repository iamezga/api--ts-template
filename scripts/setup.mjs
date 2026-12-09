import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const envExample = resolve(root, '.env.example')
const envFile = resolve(root, '.env')

const run = (command, args) =>
	new Promise((resolvePromise, reject) => {
		const child = spawn(command, args, {
			cwd: root,
			stdio: 'inherit',
			env: process.env
		})
		child.on('error', reject)
		child.on('exit', code => {
			if (code === 0) resolvePromise()
			else
				reject(
					new Error(`${command} ${args.join(' ')} exited with code ${code}`)
				)
		})
	})

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx'

if (!existsSync(envFile)) {
	copyFileSync(envExample, envFile)
	console.log('Created .env from .env.example')
}

// Ensure JWT_SECRET is a real generated value, not the .env.example
// placeholder. Production startup rejects placeholders (see
// src/core/configValidator.ts), so generate one on first setup and when
// upgrading an existing .env that still has the placeholder.
const PLACEHOLDER_JWT_SECRET = 'my_super_secret'
const envContent = readFileSync(envFile, 'utf8')
const jwtMatch = envContent.match(/^JWT_SECRET=(.*)$/m)
const currentJwtSecret = jwtMatch ? jwtMatch[1].replace(/^"|"$/g, '') : ''
if (!currentJwtSecret || currentJwtSecret === PLACEHOLDER_JWT_SECRET) {
	const generated = randomBytes(48).toString('hex')
	const updated = envContent.includes('JWT_SECRET=')
		? envContent.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${generated}`)
		: `${envContent.trimEnd()}\nJWT_SECRET=${generated}\n`
	writeFileSync(envFile, updated)
	console.log('Generated a random JWT_SECRET in .env')
}

const env = Object.create(null)
for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
	const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
	if (match) env[match[1]] = match[2].replace(/^"|"$/g, '')
}
Object.assign(process.env, env)

await run(npxCommand, ['prisma', 'generate'])
await run(npxCommand, ['prisma', 'migrate', 'deploy'])
await run(npxCommand, ['tsx', 'prisma/seed.ts'])

const port = process.env.PORT || '5000'
const server = spawn(npxCommand, ['tsx', 'src/index.ts'], {
	cwd: root,
	stdio: 'inherit',
	env: process.env
})

const timeoutAt = Date.now() + 30_000
let confirmed = false

while (Date.now() < timeoutAt) {
	try {
		const response = await fetch(`http://127.0.0.1:${port}/docs`)
		if (response.ok) {
			confirmed = true
			break
		}
	} catch {
		// Server may still be initializing.
	}
	await new Promise(resolvePromise => setTimeout(resolvePromise, 500))
}

server.kill('SIGTERM')
if (!confirmed) {
	throw new Error(
		`Server did not become reachable at http://127.0.0.1:${port}/docs`
	)
}
console.log(`Setup complete. API is reachable at http://127.0.0.1:${port}/docs`)
