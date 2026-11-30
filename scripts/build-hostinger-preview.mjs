import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const expectedHead = 'codex/seo-hostinger-preview-20261130'
const api = 'https://api-seo.goobusca.com.br'

if (process.env.CONTEXT !== 'deploy-preview' || process.env.HEAD !== expectedHead) {
  throw new Error('This build belongs only to the approved SEO Hostinger Deploy Preview branch.')
}

function publicKey(value) {
  if (typeof value !== 'string') return false
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) return false
  try {
    return JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString('utf8')).role === 'anon'
  } catch {
    return false
  }
}

const key = process.env.SEO_HOSTINGER_PREVIEW_PUBLIC_KEY_20261130?.trim()
if (!publicKey(key)) throw new Error('The SEO preview requires its build-only public Supabase credential.')

const functions = readdirSync('netlify/hostinger-preview-empty', { withFileTypes: true })
if (functions.length !== 1 || functions[0].name !== '.gitkeep' || !functions[0].isFile()) {
  throw new Error('The SEO preview functions directory must contain only its inert marker.')
}

const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !name.startsWith('VITE_') && name !== 'SEO_HOSTINGER_PREVIEW_PUBLIC_KEY_20261130'))
env.VITE_SUPABASE_URL = api
env.VITE_SUPABASE_PUBLISHABLE_KEY = key

const build = spawnSync('npm', ['run', 'build'], { env, stdio: 'inherit', shell: process.platform === 'win32' })
if (build.error || build.status !== 0 || !existsSync('dist/index.html')) {
  throw new Error('The static SEO preview build failed.')
}

const bundle = readdirSync('dist/assets').filter(name => name.endsWith('.js'))
  .map(name => readFileSync(`dist/assets/${name}`, 'utf8')).join('\n')
if (!bundle.includes(api) || bundle.includes('ynwstoflzklabkdsvtpp.supabase.co') ||
    /sb_secret_[A-Za-z0-9_-]{20,}|SUPABASE_SECRET_KEY=[A-Za-z0-9_-]{16,}/.test(bundle)) {
  throw new Error('The browser bundle failed the private-preview URL and credential checks.')
}

writeFileSync('dist/_redirects', [
  '/api /preview-unavailable.json 404!',
  '/api/* /preview-unavailable.json 404!',
  '/.netlify/functions /preview-unavailable.json 404!',
  '/.netlify/functions/* /preview-unavailable.json 404!',
  '/ /index.html 200',
  '/* /index.html 200',
  '',
].join('\n'))
writeFileSync('dist/preview-unavailable.json', JSON.stringify({ error: 'Rotinas e serviços externos estão desativados nesta prévia.' }) + '\n')
const headers = existsSync('dist/_headers') ? readFileSync('dist/_headers', 'utf8').trimEnd() : ''
writeFileSync('dist/_headers', `${headers ? `${headers}\n\n` : ''}/*\n  X-Robots-Tag: noindex, nofollow\n`)
console.log('SEO_HOSTINGER_PREVIEW_BROWSER_ONLY_READY')
