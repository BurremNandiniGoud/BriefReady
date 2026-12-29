import { preview } from 'vite'

export default async function serveBuild() {
  const server = await preview({
    configFile: false,
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  })
  return async () => server.close()
}
