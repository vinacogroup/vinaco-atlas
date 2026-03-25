import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import { createApp } from '../../server/index.js';
import path from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServeOptions {
  port: string;
  open: boolean;
}

export async function serveCommand(options: ServeOptions) {
  const PORT = options.port || '3000';
  const WEB_PORT = '5173';
  
  const rootDir = path.resolve(__dirname, '../../..');
  const webDir = path.join(rootDir, 'web');
  
  console.log(`🚀 Starting CodeAtlas server on port ${PORT}...`);
  console.log(`📁 Web directory: ${webDir}`);
  
  const webDistPath = path.join(webDir, 'dist');
  const app = await createApp({ serveStatic: true, webDistPath });
  
  const server = app.listen(PORT, async () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
    
    console.log(`🚀 Starting frontend dev server on port ${WEB_PORT}...`);
    const shellCmd = process.platform === 'win32' ? 'cmd.exe' : '/bin/bash';
    spawn(shellCmd, process.platform === 'win32' 
      ? ['/c', 'npx', 'vite', '--port', WEB_PORT]
      : ['-c', `cd "${webDir}" && npx vite --port ${WEB_PORT}`], {
      stdio: 'inherit',
      env: { ...process.env, FORCE_COLOR: '1' },
      detached: false
    });
    
    if (options.open) {
      setTimeout(async () => {
        const webUrl = `http://localhost:${WEB_PORT}`;
        console.log(`🌐 Opening web dashboard at ${webUrl}...`);
        
        try {
          await execAsync(`open ${webUrl}`);
        } catch {
          console.log(`   (Could not auto-open browser. Please open ${webUrl} manually)`);
        }
      }, 3000);
    }
  });

  process.on('SIGINT', () => {
    console.log('\n👋 Shutting down server...');
    server.close(() => {
      console.log('✅ Server stopped');
      process.exit(0);
    });
  });
}
