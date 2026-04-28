// Importa los módulos principales de Electron necesarios para crear la ventana
// y registrar canales IPC entre la interfaz gráfica y el proceso principal.
const { app, BrowserWindow, ipcMain } = require('electron');

// Importa utilidades nativas de Node.js para trabajar con archivos, sistema operativo,
// rutas del sistema y ejecución de comandos del sistema anfitrión.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

// Librería externa usada para consultar el espacio libre y total en disco.
const checkDiskSpace = require('check-disk-space').default;

// Guarda una bandera para adaptar algunas operaciones al sistema operativo Windows.
const isWindows = process.platform === 'win32';

// Convierte un valor numérico de bytes a una cadena legible para el usuario.
function formatBytes(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const size = value / 1024 ** index;
  return `${size.toFixed(size >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

// Interpreta una línea en formato CSV devuelta por tasklist en Windows.
// Esta función permite extraer de forma segura nombre del proceso, PID y memoria.
function parseWindowsCsvLine(line) {
  const values = [];
  const matcher = /"((?:[^"]|"")*)"(?:,|$)/g;
  let match = matcher.exec(line);

  while (match) {
    values.push(match[1].replace(/""/g, '"'));
    match = matcher.exec(line);
  }

  return values;
}

// Lista los archivos y carpetas de una ruta determinada.
// Además devuelve información complementaria para navegar a la carpeta padre
// y detectar si el directorio está vacío.
async function listDirectory(targetPath) {
  const currentPath = path.resolve(targetPath || app.getPath('home'));
  const entries = await fs.readdir(currentPath, { withFileTypes: true });
  const orderedEntries = entries
    .map((entry) => ({
      name: entry.name,
      path: path.join(currentPath, entry.name),
      type: entry.isDirectory() ? 'directory' : 'file',
    }))
    .sort((left, right) => {
      if (left.type !== right.type) {
        return left.type === 'directory' ? -1 : 1;
      }

      return left.name.localeCompare(right.name, 'es', { sensitivity: 'base' });
    });
  const parentPath = path.dirname(currentPath);

  return {
    currentPath,
    parentPath,
    isRoot: parentPath === currentPath,
    empty: orderedEntries.length === 0,
    entries: orderedEntries,
  };
}

// Obtiene el listado de procesos activos del sistema.
// En Windows usa tasklist y en otros sistemas usa ps.
function getProcesses() {
  return new Promise((resolve, reject) => {
    if (isWindows) {
      execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 1024 * 1024 * 8 }, (error, stdout) => {
        if (error) {
          reject(error);
          return;
        }

        const processes = stdout
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => parseWindowsCsvLine(line))
          .filter((columns) => columns.length >= 5)
          .map((columns) => ({
            name: columns[0],
            pid: Number.parseInt(columns[1], 10),
            sessionName: columns[2],
            memory: columns[4],
          }))
          .filter((processInfo) => Number.isInteger(processInfo.pid));

        resolve(processes);
      });
      return;
    }

    execFile('ps', ['-eo', 'pid=,comm='], { windowsHide: true, maxBuffer: 1024 * 1024 * 8 }, (error, stdout) => {
      if (error) {
        reject(error);
        return;
      }

      const processes = stdout
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => line.trim())
        .map((line) => {
          const firstSpace = line.indexOf(' ');
          return {
            pid: Number.parseInt(line.slice(0, firstSpace), 10),
            name: line.slice(firstSpace + 1).trim(),
            memory: 'N/D',
          };
        })
        .filter((processInfo) => Number.isInteger(processInfo.pid));

      resolve(processes);
    });
  });
}

// Finaliza un proceso a partir de su PID.
// Se valida primero que el PID sea numérico para evitar errores de ejecución.
async function killProcess(pid) {
  const numericPid = Number.parseInt(String(pid), 10);
  if (!Number.isInteger(numericPid)) {
    throw new Error('PID inválido.');
  }

  return new Promise((resolve, reject) => {
    if (isWindows) {
      execFile('taskkill', ['/PID', String(numericPid), '/F'], { windowsHide: true }, (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr || 'No se pudo finalizar el proceso.'));
          return;
        }

        resolve(stdout.trim() || `Proceso ${numericPid} finalizado.`);
      });
      return;
    }

    try {
      process.kill(numericPid, 'SIGTERM');
      resolve(`Proceso ${numericPid} finalizado.`);
    } catch (error) {
      reject(error);
    }
  });
}

// Ejecuta los comandos permitidos por la shell educativa.
// La ejecución está restringida a ls, dir, pwd y echo para mantener el entorno controlado.
async function runCommand(commandLine, cwdPath) {
  const rawInput = String(commandLine || '').trim();
  if (!rawInput) {
    throw new Error('Ingresa un comando.');
  }

  const [command, ...rest] = rawInput.split(/\s+/);
  const normalizedCommand = command.toLowerCase();
  const currentPath = path.resolve(cwdPath || app.getPath('home'));

  if (!['ls', 'dir', 'pwd', 'echo'].includes(normalizedCommand)) {
    throw new Error('Comando no permitido. Usa ls, dir, pwd o echo.');
  }

  if (normalizedCommand === 'pwd') {
    return { command: rawInput, output: currentPath };
  }

  if (normalizedCommand === 'echo') {
    return { command: rawInput, output: rest.join(' ') };
  }

  const entries = await fs.readdir(currentPath, { withFileTypes: true });
  const output = entries.length === 0
    ? 'La carpeta está vacía.'
    : entries
        .map((entry) => `${entry.isDirectory() ? '[DIR]' : '[FILE]'} ${entry.name}`)
        .join('\n');

  return { command: rawInput, output };
}

// Recupera datos del usuario actual, del sistema operativo y del almacenamiento local.
async function getSystemInfo() {
  const homeRoot = path.parse(app.getPath('home')).root;
  const diskSpace = await checkDiskSpace(homeRoot);

  return {
    username: os.userInfo().username,
    osName: os.type(),
    osVersion: os.version ? os.version() : os.release(),
    release: os.release(),
    freeDisk: formatBytes(diskSpace.free),
    totalDisk: formatBytes(diskSpace.size),
    host: os.hostname(),
    currentPath: app.getPath('home'),
  };
}

// Crea la ventana principal de la aplicación de escritorio.
// En desarrollo carga Vite y en producción abre el archivo compilado de dist.
function createWindow() {
  const window = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1200,
    minHeight: 760,
    title: 'Mini Sistema Operativo',
    backgroundColor: '#f4efe4',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (app.isPackaged) {
    window.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    return;
  }

  window.loadURL('http://127.0.0.1:5173');
}

// Cuando Electron está listo, registra los canales IPC y crea la ventana principal.
app.whenReady().then(() => {
  // Canal para el módulo de exploración de archivos.
  ipcMain.handle('system:list-directory', (_, targetPath) => listDirectory(targetPath));

  // Canal para el módulo de procesos.
  ipcMain.handle('system:list-processes', () => getProcesses());
  ipcMain.handle('system:kill-process', (_, pid) => killProcess(pid));

  // Canal para la shell educativa.
  ipcMain.handle('system:run-command', (_, commandLine, cwdPath) => runCommand(commandLine, cwdPath));

  // Canal para la información general del sistema.
  ipcMain.handle('system:get-info', () => getSystemInfo());

  createWindow();

  // En macOS recrea la ventana si el usuario reactiva la aplicación sin ventanas abiertas.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Cierra la aplicación al cerrar todas las ventanas, salvo el comportamiento tradicional de macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
