// Importa las utilidades seguras de Electron que permiten exponer una API controlada al frontend.
const { contextBridge, ipcRenderer } = require('electron');

// Publica una API mínima y explícita en window.systemApi.
// De esta forma la interfaz gráfica no accede directamente a Node.js,
// sino que usa métodos seguros que delegan en el proceso principal.
contextBridge.exposeInMainWorld('systemApi', {
  // Solicita el contenido del directorio actual o de la ruta recibida.
  listDirectory: (targetPath) => ipcRenderer.invoke('system:list-directory', targetPath),

  // Pide al proceso principal el listado de procesos activos del sistema.
  listProcesses: () => ipcRenderer.invoke('system:list-processes'),

  // Envía el PID seleccionado para finalizarlo desde el proceso principal.
  killProcess: (pid) => ipcRenderer.invoke('system:kill-process', pid),

  // Ejecuta uno de los comandos permitidos por la shell educativa.
  runCommand: (commandLine, cwdPath) => ipcRenderer.invoke('system:run-command', commandLine, cwdPath),

  // Recupera la información general del sistema operativo y del usuario actual.
  getSystemInfo: () => ipcRenderer.invoke('system:get-info'),
});
