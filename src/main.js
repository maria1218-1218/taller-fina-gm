// Importa la hoja de estilos principal de la aplicación.
import './style.css';

// Relaciona el identificador interno de cada módulo con el título visible en pantalla.
const sectionTitles = {
  explorer: 'Explorador de Archivos',
  processes: 'Gestión de Procesos',
  shell: 'Shell Educativa',
  info: 'Información del Sistema',
};

// Define la lista de comandos permitidos por la shell educativa.
const allowedShellCommands = ['ls', 'dir', 'pwd', 'echo'];

// Crea una API simulada para el modo navegador.
// Este modo se usa cuando la interfaz se abre sin Electron y permite probar el diseño.
function createFallbackApi() {
  const rootPath = 'C:/preview';

  // Estructura de carpetas simulada para imitar un pequeño sistema de archivos.
  const tree = {
    'C:/preview': [
      { name: 'documentos', path: 'C:/preview/documentos', type: 'directory' },
      { name: 'scripts', path: 'C:/preview/scripts', type: 'directory' },
      { name: 'README.txt', path: 'C:/preview/README.txt', type: 'file' },
    ],
    'C:/preview/documentos': [
      { name: 'Taller.pdf', path: 'C:/preview/documentos/Taller.pdf', type: 'file' },
      { name: 'notas.txt', path: 'C:/preview/documentos/notas.txt', type: 'file' },
    ],
    'C:/preview/scripts': [
      { name: 'demo.js', path: 'C:/preview/scripts/demo.js', type: 'file' },
    ],
  };

  return {
    // Devuelve el contenido de la carpeta simulada solicitada.
    async listDirectory(targetPath) {
      const currentPath = targetPath || rootPath;
      const entries = tree[currentPath] || [];
      const parentPath = currentPath === rootPath ? rootPath : currentPath.split('/').slice(0, -1).join('/');

      return {
        currentPath,
        parentPath,
        isRoot: currentPath === rootPath,
        empty: entries.length === 0,
        entries,
      };
    },

    // Devuelve una lista fija de procesos para el modo de previsualización.
    async listProcesses() {
      return [
        { pid: 1044, name: 'explorer.exe', memory: '112 MB' },
        { pid: 2496, name: 'code.exe', memory: '326 MB' },
        { pid: 3152, name: 'node.exe', memory: '58 MB' },
      ];
    },

    // Simula la finalización de un proceso para que el flujo visual sea demostrable en navegador.
    async killProcess(pid) {
      return `Modo navegador: PID ${pid} marcado como finalizado.`;
    },

    // Simula la shell aceptando únicamente los comandos permitidos por el taller.
    async runCommand(commandLine, cwdPath) {
      const input = String(commandLine || '').trim();
      const [command, ...rest] = input.split(/\s+/);
      const normalized = command?.toLowerCase();

      if (!['ls', 'dir', 'pwd', 'echo'].includes(normalized)) {
        throw new Error('Comando no permitido. Usa ls, dir, pwd o echo.');
      }

      if (normalized === 'pwd') {
        return { command: input, output: cwdPath || rootPath };
      }

      if (normalized === 'echo') {
        return { command: input, output: rest.join(' ') };
      }

      const data = await this.listDirectory(cwdPath || rootPath);
      const output = data.entries.map((entry) => `${entry.type === 'directory' ? '[DIR]' : '[FILE]'} ${entry.name}`).join('\n');
      return { command: input, output: output || 'La carpeta está vacía.' };
    },

    // Devuelve información simulada del sistema para la previsualización web.
    async getSystemInfo() {
      return {
        username: 'preview',
        osName: navigator.platform,
        osVersion: navigator.userAgent,
        release: 'Modo navegador',
        freeDisk: 'N/D',
        totalDisk: 'N/D',
        host: window.location.hostname || 'localhost',
        currentPath: rootPath,
      };
    },
  };
}

// Usa la API real de Electron cuando existe; si no, cae al modo de simulación.
const api = window.systemApi ?? createFallbackApi();

// Estado central de la interfaz.
// Aquí se guarda el módulo activo, la ruta actual y los datos cargados en pantalla.
const state = {
  currentSection: 'explorer',
  currentPath: '',
  explorer: null,
  processes: [],
  shellHistory: [],
  systemInfo: null,
  isDesktopRuntime: Boolean(window.systemApi),
};

// Agrupa las referencias a los elementos del DOM para no consultarlos repetidamente.
const elements = {
  navButtons: [...document.querySelectorAll('.nav-button')],
  panels: [...document.querySelectorAll('.module-panel')],
  sectionTitle: document.querySelector('#section-title'),
  banner: document.querySelector('#global-message'),
  runtimeBadge: document.querySelector('#runtime-badge'),
  runtimeDetail: document.querySelector('#runtime-detail'),
  sidebarUser: document.querySelector('#sidebar-user'),
  sidebarOs: document.querySelector('#sidebar-os'),
  sidebarPath: document.querySelector('#sidebar-path'),
  goUp: document.querySelector('#go-up'),
  refreshDir: document.querySelector('#refresh-dir'),
  currentPath: document.querySelector('#current-path'),
  directoryMeta: document.querySelector('#directory-meta'),
  emptyDirectory: document.querySelector('#empty-directory'),
  fileList: document.querySelector('#file-list'),
  refreshProcesses: document.querySelector('#refresh-processes'),
  pidInput: document.querySelector('#pid-input'),
  killProcess: document.querySelector('#kill-process'),
  processList: document.querySelector('#process-list'),
  shellForm: document.querySelector('#shell-form'),
  shellInput: document.querySelector('#shell-input'),
  shellOutput: document.querySelector('#shell-output'),
  refreshInfo: document.querySelector('#refresh-info'),
  infoGrid: document.querySelector('#info-grid'),
};

// Escapa caracteres especiales antes de insertar texto en plantillas HTML.
// Esto evita que una cadena dinámica rompa la interfaz o se interprete como HTML real.
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Valida el texto ingresado en la shell antes de enviarlo al proceso principal.
// Con esto se evita generar errores esperados en la consola de Electron.
function validateShellCommand(commandLine) {
  const rawInput = String(commandLine || '').trim();

  if (!rawInput) {
    return 'Escribe un comando para continuar.';
  }

  const [command] = rawInput.split(/\s+/);
  const normalizedCommand = command.toLowerCase();

  if (!allowedShellCommands.includes(normalizedCommand)) {
    return 'Comando no permitido. Usa ls, dir, pwd o echo.';
  }

  return null;
}

// Muestra un mensaje global arriba del área de trabajo con distintos tonos visuales.
function setBanner(message, tone = 'info') {
  if (!message) {
    elements.banner.textContent = '';
    elements.banner.className = 'banner hidden';
    return;
  }

  elements.banner.textContent = message;
  elements.banner.className = `banner banner-${tone}`;
}

// Cambia el módulo visible en pantalla y actualiza el estado del menú lateral.
function switchSection(sectionId) {
  state.currentSection = sectionId;
  elements.sectionTitle.textContent = sectionTitles[sectionId];

  for (const button of elements.navButtons) {
    button.classList.toggle('is-active', button.dataset.section === sectionId);
  }

  for (const panel of elements.panels) {
    const isVisible = panel.id === `section-${sectionId}`;
    panel.classList.toggle('is-active', isVisible);
    panel.classList.toggle('hidden-panel', !isVisible);
  }
}

// Informa si la aplicación se está ejecutando como escritorio real o como previsualización web.
function renderRuntime() {
  elements.runtimeBadge.textContent = state.isDesktopRuntime ? 'Modo escritorio' : 'Modo previsualización';
  elements.runtimeBadge.classList.toggle('runtime-preview', !state.isDesktopRuntime);
  elements.runtimeDetail.textContent = state.isDesktopRuntime
    ? 'La app está usando Electron y tiene acceso a archivos, procesos y sistema.'
    : 'La UI corre en navegador. Los datos se simulan para validar diseño y flujo.';
}

// Refresca el resumen visible en la barra lateral con usuario, sistema y ruta actual.
function renderSidebarInfo() {
  elements.sidebarUser.textContent = state.systemInfo?.username || '-';
  elements.sidebarOs.textContent = state.systemInfo ? `${state.systemInfo.osName} ${state.systemInfo.release}` : '-';
  elements.sidebarPath.textContent = state.currentPath || state.systemInfo?.currentPath || '-';
}

// Dibuja el listado de archivos y carpetas del explorador.
function renderExplorer() {
  if (!state.explorer) {
    return;
  }

  elements.currentPath.textContent = state.explorer.currentPath;
  elements.directoryMeta.textContent = `${state.explorer.entries.length} elementos encontrados`;
  elements.goUp.disabled = state.explorer.isRoot;
  elements.emptyDirectory.classList.toggle('hidden', !state.explorer.empty);

  elements.fileList.innerHTML = state.explorer.entries
    .map(
      (entry) => `
        <button
          type="button"
          class="file-row"
          data-entry-path="${escapeHtml(entry.path)}"
          data-entry-type="${escapeHtml(entry.type)}"
        >
          <span class="file-badge">${entry.type === 'directory' ? 'DIR' : 'FILE'}</span>
          <span class="file-name">${escapeHtml(entry.name)}</span>
          <span class="file-path">${escapeHtml(entry.path)}</span>
        </button>
      `,
    )
    .join('');
}

// Dibuja la tabla de procesos activos.
function renderProcesses() {
  elements.processList.innerHTML = state.processes
    .map(
      (processInfo) => `
        <tr data-pid="${processInfo.pid}">
          <td>${processInfo.pid}</td>
          <td>${escapeHtml(processInfo.name)}</td>
          <td>${escapeHtml(processInfo.memory || 'N/D')}</td>
          <td>
            <button type="button" class="inline-button" data-kill-pid="${processInfo.pid}">Finalizar</button>
          </td>
        </tr>
      `,
    )
    .join('');
}

// Muestra el historial de comandos ejecutados en la shell educativa.
function renderShellHistory() {
  if (state.shellHistory.length === 0) {
    elements.shellOutput.textContent = 'Esperando comandos...';
    return;
  }

  elements.shellOutput.textContent = state.shellHistory
    .map((entry) => {
      const prefix = entry.status === 'error' ? '[ERROR]' : '[OK]';
      return `${prefix} ${entry.command}\n${entry.output}`;
    })
    .join('\n\n');
}

// Construye las tarjetas con información del sistema operativo.
function renderSystemInfo() {
  if (!state.systemInfo) {
    return;
  }

  const cards = [
    { label: 'Usuario actual', value: state.systemInfo.username },
    { label: 'Sistema operativo', value: `${state.systemInfo.osName} ${state.systemInfo.release}` },
    { label: 'Versión', value: state.systemInfo.osVersion },
    { label: 'Espacio libre', value: state.systemInfo.freeDisk },
    { label: 'Capacidad total', value: state.systemInfo.totalDisk },
    { label: 'Host', value: state.systemInfo.host },
  ];

  elements.infoGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="info-card">
          <p>${escapeHtml(card.label)}</p>
          <strong>${escapeHtml(card.value)}</strong>
        </article>
      `,
    )
    .join('');
}

// Consulta el directorio actual mediante la API y actualiza la vista del explorador.
async function loadExplorer(targetPath = state.currentPath) {
  const explorerData = await api.listDirectory(targetPath);
  state.explorer = explorerData;
  state.currentPath = explorerData.currentPath;
  renderExplorer();
  renderSidebarInfo();
}

// Consulta el listado de procesos y lo ordena por PID para presentarlo en pantalla.
async function loadProcesses() {
  const processes = await api.listProcesses();
  state.processes = processes.sort((left, right) => left.pid - right.pid);
  renderProcesses();
}

// Recupera la información del sistema y refresca los paneles relacionados.
async function loadSystemInfo() {
  state.systemInfo = await api.getSystemInfo();
  renderSystemInfo();
  renderSidebarInfo();
}

// Centraliza la lógica para finalizar un proceso y luego refrescar la tabla.
async function handleKillProcess(pid) {
  if (!pid) {
    setBanner('Ingresa o selecciona un PID válido.', 'error');
    return;
  }

  const result = await api.killProcess(pid);
  setBanner(result, 'success');
  elements.pidInput.value = '';
  await loadProcesses();
}

// Cambia de módulo cuando el usuario usa la navegación lateral.
elements.navButtons.forEach((button) => {
  button.addEventListener('click', () => {
    switchSection(button.dataset.section);
  });
});

// Sube al directorio padre desde el explorador de archivos.
elements.goUp.addEventListener('click', async () => {
  try {
    await loadExplorer(state.explorer?.parentPath);
    setBanner('', 'info');
  } catch (error) {
    setBanner(error.message, 'error');
  }
});

// Vuelve a consultar el directorio actual sin reiniciar la aplicación.
elements.refreshDir.addEventListener('click', async () => {
  try {
    await loadExplorer(state.currentPath);
    setBanner('Listado de archivos actualizado.', 'success');
  } catch (error) {
    setBanner(error.message, 'error');
  }
});

// Atiende clics sobre el listado de archivos.
// Si el elemento es una carpeta entra en ella; si es archivo sólo lo informa.
elements.fileList.addEventListener('click', async (event) => {
  const row = event.target.closest('.file-row');
  if (!row) {
    return;
  }

  const entryPath = row.dataset.entryPath;
  const entryType = row.dataset.entryType;

  if (entryType === 'directory') {
    try {
      await loadExplorer(entryPath);
      setBanner('', 'info');
    } catch (error) {
      setBanner(error.message, 'error');
    }
    return;
  }

  setBanner(`Archivo seleccionado: ${entryPath}`, 'info');
});

// Refresca el módulo de procesos cuando el usuario lo solicita.
elements.refreshProcesses.addEventListener('click', async () => {
  try {
    await loadProcesses();
    setBanner('Lista de procesos actualizada.', 'success');
  } catch (error) {
    setBanner(error.message, 'error');
  }
});

// Finaliza el proceso escrito manualmente en la caja de PID.
elements.killProcess.addEventListener('click', async () => {
  try {
    await handleKillProcess(elements.pidInput.value);
  } catch (error) {
    setBanner(error.message, 'error');
  }
});

// Permite seleccionar un PID desde la tabla o finalizarlo con el botón de cada fila.
elements.processList.addEventListener('click', async (event) => {
  const killButton = event.target.closest('[data-kill-pid]');
  const row = event.target.closest('tr');

  if (row?.dataset.pid) {
    elements.pidInput.value = row.dataset.pid;
  }

  if (!killButton) {
    return;
  }

  try {
    await handleKillProcess(killButton.dataset.killPid);
  } catch (error) {
    setBanner(error.message, 'error');
  }
});

// Ejecuta los comandos escritos por el usuario y guarda el historial en pantalla.
elements.shellForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const command = elements.shellInput.value.trim();

  const validationError = validateShellCommand(command);
  if (validationError) {
    state.shellHistory.unshift({ command: command || '(vacío)', output: validationError, status: 'error' });
    state.shellHistory = state.shellHistory.slice(0, 12);
    renderShellHistory();
    setBanner(validationError, 'error');
    return;
  }

  try {
    const result = await api.runCommand(command, state.currentPath || state.systemInfo?.currentPath);
    state.shellHistory.unshift({ ...result, status: 'ok' });
    state.shellHistory = state.shellHistory.slice(0, 12);
    renderShellHistory();
    elements.shellInput.value = '';
    setBanner(`Comando ejecutado: ${result.command}`, 'success');
  } catch (error) {
    state.shellHistory.unshift({ command, output: error.message, status: 'error' });
    state.shellHistory = state.shellHistory.slice(0, 12);
    renderShellHistory();
    setBanner(error.message, 'error');
  }
});

// Refresca la información del sistema bajo demanda.
elements.refreshInfo.addEventListener('click', async () => {
  try {
    await loadSystemInfo();
    setBanner('Información del sistema actualizada.', 'success');
  } catch (error) {
    setBanner(error.message, 'error');
  }
});

// Punto de arranque de la interfaz.
// Inicializa el modo de ejecución, activa el primer módulo y carga los datos base.
async function init() {
  renderRuntime();
  switchSection('explorer');

  try {
    await Promise.all([loadSystemInfo(), loadExplorer(), loadProcesses()]);
    setBanner('Sistema listo para usar.', 'success');
  } catch (error) {
    setBanner(error.message, 'error');
  }
}

// Ejecuta la inicialización apenas se carga el módulo principal del frontend.
init();
