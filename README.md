# Mini Sistema Operativo Educativo

## 1. Descripción general

Este proyecto corresponde al desarrollo de un mini sistema operativo educativo solicitado en el taller de laboratorio. La aplicación fue construida con una interfaz gráfica modular capaz de integrar funciones básicas de exploración de archivos, gestión de procesos, ejecución de comandos controlados y visualización de información del sistema.

La solución se implementó como una aplicación de escritorio usando Electron y Vite. Esta decisión técnica se tomó porque los requerimientos del taller exigen acceso real al sistema de archivos, a los procesos activos del sistema operativo y a datos del entorno local, algo que un navegador web por sí solo no puede ofrecer de forma segura ni completa.

## 2. Objetivo del proyecto

Construir una aplicación denominada Mini Sistema Operativo que permita:

- Explorar archivos y carpetas del sistema.
- Consultar y finalizar procesos activos mediante PID.
- Ejecutar comandos básicos permitidos en una shell educativa.
- Mostrar información del usuario y del sistema operativo.
- Integrar todos los módulos dentro de una única interfaz gráfica clara, organizada y fácil de usar.

## 3. Tecnologías utilizadas

- Electron: para convertir la aplicación en una app de escritorio con acceso controlado a recursos del sistema.
- Vite: para servir y compilar el frontend de forma rápida.
- JavaScript: para la lógica del proceso principal y la interfaz.
- HTML5: para la estructura de la interfaz.
- CSS3: para el diseño visual y la adaptación responsive.
- Node.js: para acceso a archivos, procesos y datos del sistema operativo.
- check-disk-space: para consultar espacio libre y total en disco.

## 4. Estructura general del proyecto

```text
maria del mar 4/
├─ electron/
│  ├─ main.cjs
│  └─ preload.cjs
├─ src/
│  ├─ main.js
│  └─ style.css
├─ index.html
├─ package.json
├─ package-lock.json
├─ Proyecto_final.pdf
└─ README.md
```

## 5. Explicación de la arquitectura

La aplicación se divide en tres capas principales:

### 5.1. Proceso principal

Se encuentra en electron/main.cjs. Esta capa controla la ventana de Electron y ejecuta las operaciones sensibles del sistema, como:

- Leer directorios.
- Listar procesos.
- Finalizar procesos.
- Ejecutar comandos permitidos.
- Consultar información del sistema.

### 5.2. Capa de comunicación segura

Se encuentra en electron/preload.cjs. Esta capa expone una API limitada al frontend mediante window.systemApi. Gracias a este puente seguro, la interfaz puede pedir datos al proceso principal sin tener acceso directo a Node.js.

### 5.3. Interfaz gráfica

Está compuesta por index.html, src/main.js y src/style.css. Aquí se construyen los módulos visibles al usuario, se administran eventos, se actualiza la pantalla y se muestran los resultados de cada operación.

## 6. Paso a paso de cómo se realizó el proyecto

### Paso 1. Lectura del requerimiento

Primero se revisó el PDF del taller para identificar los módulos obligatorios y los requerimientos funcionales. A partir de esa lectura se definieron los siguientes bloques del sistema:

- Explorador de archivos.
- Gestión de procesos.
- Shell educativa.
- Información del sistema.
- Ventana principal con acceso a todos los módulos.

### Paso 2. Elección del entorno de desarrollo

Se eligió Electron como contenedor de escritorio y Vite como entorno de desarrollo del frontend. Esta combinación permite desarrollar una interfaz moderna sin perder acceso al sistema operativo local.

### Paso 3. Creación de la ventana principal

En el archivo electron/main.cjs se construyó la ventana principal llamada Mini Sistema Operativo. En este archivo también se configuró el modo de desarrollo para cargar la aplicación desde Vite y el modo de producción para cargar la carpeta dist.

### Paso 4. Creación del puente seguro entre frontend y backend

En el archivo electron/preload.cjs se expuso la API window.systemApi. Esta API permite que el frontend solicite acciones concretas al proceso principal, por ejemplo:

- listDirectory
- listProcesses
- killProcess
- runCommand
- getSystemInfo

### Paso 5. Implementación del módulo Explorador de Archivos

Se creó una vista que permite:

- Mostrar la ruta actual.
- Listar carpetas y archivos.
- Refrescar el contenido del directorio.
- Subir al directorio padre.
- Mostrar un mensaje cuando la carpeta esté vacía.

Esta funcionalidad se apoya en fs.readdir desde el proceso principal.

### Paso 6. Implementación del módulo Gestión de Procesos

Se agregó una tabla para mostrar los procesos activos. En Windows se usa tasklist para recuperar la información del sistema. Además, se incluyó un campo para escribir el PID y un botón para finalizar el proceso seleccionado.

### Paso 7. Implementación del módulo Shell Educativa

Se creó un formulario simple para ejecutar únicamente los comandos permitidos por el taller:

- ls
- dir
- pwd
- echo

La salida del comando se muestra dentro de una consola visual en la interfaz. La ejecución se hace sobre la ruta activa del explorador para mantener coherencia con el módulo de archivos.

### Paso 8. Implementación del módulo Información del Sistema

Se agregó una sección que muestra:

- Usuario actual.
- Sistema operativo.
- Versión del sistema.
- Espacio libre en disco.
- Capacidad total del disco.
- Nombre del host.

Para esto se usaron funciones del módulo os de Node.js y la librería check-disk-space.

### Paso 9. Diseño de la interfaz gráfica

Se diseñó una interfaz con dos áreas principales:

- Barra lateral con navegación y resumen del sistema.
- Área de trabajo donde se activa cada módulo.

También se añadieron estilos responsivos para que la interfaz se adapte a pantallas medianas y pequeñas.

### Paso 10. Validación y pruebas

Finalmente, se ejecutó la compilación del proyecto para comprobar que el frontend funcionara correctamente. Además, se verificó el arranque de Electron y la carga de la interfaz sin errores de sintaxis.

## 7. Cómo ejecutar el proyecto

### Requisitos previos

- Tener Node.js instalado.
- Tener npm disponible en la terminal.

### Instalación de dependencias

```bash
npm install
```

### Ejecución en modo desarrollo

Este comando abre Vite y Electron al mismo tiempo:

```bash
npm run app:dev
```

### Ejecutar solo la aplicación de escritorio

Si Vite ya está levantado o si se quiere abrir únicamente Electron:

```bash
npm run electron
```

### Compilar el frontend

```bash
npm run build
```

## 8. Explicación de los archivos principales

### electron/main.cjs

Contiene la lógica del proceso principal. Desde aquí se crean la ventana, los canales IPC y las funciones que interactúan con el sistema operativo.

### electron/preload.cjs

Define el puente seguro entre Electron y la interfaz gráfica. Es el archivo responsable de exponer window.systemApi.

### index.html

Contiene la estructura base de la interfaz: barra lateral, encabezado y secciones de cada módulo.

### src/main.js

Contiene toda la lógica de la interfaz. Administra el estado, actualiza la vista, escucha eventos del usuario y llama a la API expuesta por Electron.

### src/style.css

Contiene el diseño visual de toda la aplicación: distribución, colores, tarjetas, tabla de procesos, shell y comportamiento responsive.

## 9. Comentarios agregados en el código

Todos los archivos de código ejecutable y de interfaz fueron comentados con fines pedagógicos para explicar:

- Qué hace cada bloque.
- Qué función cumple cada módulo.
- Cómo se conectan la interfaz y el sistema.
- Dónde se ejecuta cada responsabilidad.

Observación: package.json no fue comentado directamente porque el formato JSON no admite comentarios válidos por sintaxis. Su función queda explicada en este README.

## 10. Resultados obtenidos

El proyecto entrega una aplicación funcional que cumple con los requerimientos principales del taller:

- Exploración de archivos con navegación entre carpetas.
- Gestión de procesos por PID.
- Shell educativa restringida a comandos básicos.
- Visualización de información del sistema.
- Interfaz principal limpia y modular.

## 11. Conclusión

El desarrollo de este mini sistema operativo educativo permitió integrar conceptos fundamentales de sistemas operativos y desarrollo de interfaces gráficas. La solución implementada demuestra cómo una aplicación de escritorio puede centralizar operaciones de archivos, procesos, comandos y monitoreo del sistema dentro de una misma estructura modular.

Además de resolver los requerimientos del taller, el proyecto queda organizado y documentado para facilitar su comprensión, mantenimiento y presentación en un contexto académico.
