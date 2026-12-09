const { app, BrowserWindow, dialog, session, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const BUILD_DIR = path.join(__dirname, '..', 'build');

const MIME_TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'application/javascript; charset=utf-8',
	'.mjs': 'application/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.woff2': 'font/woff2',
	'.woff': 'font/woff',
	'.ttf': 'font/ttf',
	'.ico': 'image/x-icon'
};

let server = null;

function startStaticServer() {
	return new Promise((resolve, reject) => {
		server = http.createServer((req, res) => {
			const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
			let relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
			let filePath = path.resolve(BUILD_DIR, relPath);

			// Prevent path traversal outside build/
			if (!filePath.startsWith(BUILD_DIR)) {
				res.writeHead(403);
				res.end('Forbidden');
				return;
			}

			if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
				filePath = path.join(filePath, 'index.html');
			}
			if (!fs.existsSync(filePath)) {
				filePath = path.join(BUILD_DIR, 'index.html');
			}

			const ext = path.extname(filePath).toLowerCase();
			res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
			fs.createReadStream(filePath).pipe(res);
		});

		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const addr = server.address();
			resolve(`http://127.0.0.1:${addr.port}/`);
		});
	});
}

async function createWindow() {
	const url = await startStaticServer();

	const win = new BrowserWindow({
		width: 1440,
		height: 900,
		minWidth: 1024,
		minHeight: 680,
		title: 'Planta H₂ · SMR — Carta Sinóptica de Masa y Energía',
		backgroundColor: '#0b111e',
		icon: path.join(__dirname, 'icon.ico'),
		autoHideMenuBar: true,
		webPreferences: {
			contextIsolation: true,
			nodeIntegration: false
		}
	});

	session.defaultSession.on('will-download', (_event, item) => {
		const defaultPath = path.join(app.getPath('downloads'), item.getFilename());
		const chosen = dialog.showSaveDialogSync(win, {
			title: 'Guardar archivo exportado',
			defaultPath
		});
		if (chosen) {
			item.setSavePath(chosen);
		} else {
			item.cancel();
		}
	});

	win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
		if (/^https?:\/\//i.test(targetUrl)) {
			void shell.openExternal(targetUrl);
		}
		return { action: 'deny' };
	});

	await win.loadURL(url);
}

app.whenReady().then(() => {
	createWindow().catch((err) => {
		dialog.showErrorBox('Error al iniciar Planta H₂ SMR', String(err));
		app.quit();
	});

	app.on('activate', () => {
		if (BrowserWindow.getAllWindows().length === 0) {
			void createWindow();
		}
	});
});

app.on('window-all-closed', () => {
	if (server) {
		server.close();
		server = null;
	}
	if (process.platform !== 'darwin') {
		app.quit();
	}
});
