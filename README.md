# TableroQA — Dashboard de Calidad para Azure DevOps

Dashboard web interno para el equipo QA del proyecto **Éxodo**. Centraliza y visualiza métricas de bugs y test cases directamente desde Azure DevOps, agrupadas por wave (período de 2 semanas) e iteración.

---

## ¿Para qué sirve?

- Seguimiento del estado de bugs por producto, área y wave.
- Comparación entre la wave actual y la wave anterior.
- Identificación de bugs recurrentes entre 3 waves consecutivos.
- Métricas de test cases: aprobados, fallidos y bloqueados por producto.
- Tiempos de resolución de bugs con ranking por producto.
- Tasas de detección por ejecución de pruebas.

---

## Capturas de pantalla

> Puedes añadir imágenes aquí luego de ejecutar el proyecto localmente.

---

## Tecnologías

| Tecnología | Uso |
|---|---|
| React 18 + Vite | UI y servidor de desarrollo |
| Tailwind CSS | Estilos |
| Chart.js + react-chartjs-2 | Gráficos interactivos |
| Axios | Peticiones HTTP a Azure DevOps |

---

## Requisitos previos

- [Node.js](https://nodejs.org/) v18 o superior
- npm v9 o superior
- Acceso a un proyecto en **Azure DevOps** con permisos de lectura
- Un **PAT (Personal Access Token)** de Azure DevOps con scope `Work Items (Read)` y `Test Management (Read)`

---

## Cómo generar el PAT en Azure DevOps

1. Inicia sesión en [dev.azure.com](https://dev.azure.com).
2. Haz clic en tu avatar (esquina superior derecha) → **Personal Access Tokens**.
3. Clic en **New Token**.
4. Asigna un nombre, selecciona la organización y configura los scopes:
   - `Work Items` → **Read**
   - `Test Management` → **Read**
5. Copia el token generado (solo se muestra una vez).

---

## Instalación y ejecución local

```bash
# 1. Clonar el repositorio
git clone https://github.com/jeanfranco9999/tablero.git
cd tablero

# 2. Instalar dependencias
npm install

# 3. Iniciar el servidor de desarrollo
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173) en tu navegador.

---

## Configuración inicial

Al abrir el dashboard por primera vez, aparece el panel de configuración. Ingresa:

| Campo | Descripción | Ejemplo |
|---|---|---|
| Organización | Nombre de tu organización en Azure DevOps | `mi-empresa` |
| Proyecto | Nombre del proyecto | `Exodo` |
| PAT | Personal Access Token generado anteriormente | `xxxx...` |

La configuración se guarda en `localStorage` del navegador. **Nunca se sube al servidor ni al repositorio.**

---

## Uso del dashboard

### Selección de fechas (Wave actual)
Usa el selector de rango de fechas para definir la **wave actual** (período de 2 semanas). El dashboard calcula automáticamente las dos waves anteriores para comparación.

### Filtro por producto
El filtro de producto permite aislar métricas para un producto específico del proyecto.

### Gráficos disponibles

| Gráfico | Descripción |
|---|---|
| **Clasificación de Bugs** | Estado de bugs (Activo, Resuelto, Cerrado) por producto |
| **Bugs por Producto** | Barras apiladas por área/tipo; clic para ver detalle |
| **Comparación de Waves** | Bug count wave actual vs wave anterior |
| **Bugs Recurrentes** | Patrones de bugs que aparecen en 2 o más waves |
| **Tiempo de Resolución** | Ranking de tiempo medio de resolución por producto |
| **Tasa de Detección** | Bugs detectados por ejecución de pruebas |
| **Test Cases por Producto** | Resultados de test cases (pass/fail/blocked) por producto |
| **Resumen de Tests** | Vista agregada de resultados de test cases |

---

## Nomenclatura de bugs

Para que el agrupamiento funcione correctamente, los bugs en Azure DevOps deben seguir el formato:

```
[Producto] [Componente] - descripción breve
```

**Ejemplo:** `HORUS CCW - El modal no cierra al hacer clic fuera`

---

## Comandos disponibles

```bash
npm run dev       # Servidor local en http://localhost:5173
npm run build     # Build de producción en /dist
npm run preview   # Previsualizar el build de producción
```

---

## Notas de seguridad

- El PAT se almacena únicamente en `localStorage` del navegador.
- **Nunca compartas ni commitees tu PAT.**
- Las peticiones a Azure DevOps se realizan a través de un proxy Vite (`/azure-api`) para evitar problemas de CORS en desarrollo.

---

## Estructura del proyecto

```
src/
├── App.jsx                          # Raíz: layout, estado global
├── config.js                        # Colores, constantes, configuración por defecto
├── hooks/
│   └── useAzureDevOps.js            # Fetching de datos (bugs, test cases, iteraciones)
├── services/
│   └── azureApi.js                  # Cliente Axios y funciones de API Azure DevOps
├── utils/
│   ├── bugSimilarity.js             # Agrupación de bugs por similitud
│   └── dateHelpers.js               # Helpers de fechas y waves
└── components/
    ├── ui/                          # Componentes de interfaz (filtros, modales, config)
    └── charts/                      # Gráficos del dashboard
```
