# TableroQA — QA Dashboard

Dashboard interno para el equipo QA del proyecto **Éxodo** (Azure DevOps). Muestra métricas de bugs y test cases agrupadas por wave (período de 2 semanas) e iteración.

## Stack

- **React 18 + Vite** — UI y servidor de desarrollo
- **Tailwind CSS** — estilos
- **Chart.js + react-chartjs-2** — gráficos
- **Axios** — peticiones HTTP con proxy Vite hacia Azure DevOps

## Comandos

```bash
npm install      # instalar dependencias
npm run dev      # servidor local en http://localhost:5173
npm run build    # build de producción en /dist
npm run preview  # previsualizar el build
```

## Arquitectura

```
src/
├── App.jsx                          # raíz: layout, estado global, configuración
├── config.js                        # colores, constantes, DEFAULT_CONFIG, STORAGE_KEY
├── index.css
├── main.jsx
├── hooks/
│   └── useAzureDevOps.js            # fetching de datos (bugs, test cases, iteraciones)
├── services/
│   └── azureApi.js                  # cliente Axios, funciones de API Azure DevOps
├── utils/
│   ├── bugSimilarity.js             # agrupación de bugs por prefijo y similitud Jaccard
│   └── dateHelpers.js               # helpers de fechas
└── components/
    ├── ui/
    │   ├── BugDetailModal.jsx        # modal con imágenes de un bug
    │   ├── Card.jsx
    │   ├── ConfigPanel.jsx           # panel de configuración (org, proyecto, PAT)
    │   ├── DateRangePicker.jsx
    │   ├── ErrorMessage.jsx
    │   ├── Loader.jsx
    │   ├── ProductFilter.jsx
    │   └── WaveSelector.jsx
    └── charts/
        ├── BugClassificationChart.jsx   # bugs por estado y producto
        ├── BugsComparisonSection.jsx    # wave actual vs wave anterior
        ├── BugsByProductChart.jsx       # barras apiladas por área/tipo, clicable
        ├── RecurringBugsChart.jsx       # patrones de bugs en 3 waves consecutivos
        ├── ResolutionTimeChart.jsx
        ├── TestByProductChart.jsx
        └── TestSummaryChart.jsx
```

## Proxy Vite

El servidor de desarrollo proxea `/azure-api` → `https://dev.azure.com` para evitar CORS. La autenticación usa Basic auth con un PAT (Personal Access Token) que el usuario ingresa en el panel de configuración y se guarda en `localStorage` bajo la clave `qa_dashboard_config`.

**Nunca commitear credenciales ni tokens.**

## Convenciones clave

### Nomenclatura de bugs
Los bugs deben seguir el formato `[Producto] [Componente] - descripción` para que el agrupamiento por prefijo funcione correctamente. Ejemplo: `HORUS CCW - El modal no cierra al hacer clic fuera`.

### Waves
Cada wave dura 2 semanas. El dashboard calcula 3 waves consecutivos hacia atrás desde el rango de fechas seleccionado:
- **Antepasado**: de `actualStart - 28 días` a `actualStart - 15 días`
- **Pasado**: de `actualStart - 14 días` a `actualStart - 1 día`
- **Actual**: el rango de fechas seleccionado por el usuario

### Imágenes de bugs
`getBugDetail` busca imágenes en tres fuentes (en orden):
1. URLs `/_apis/wit/attachments/{guid}` embebidas en el HTML de descripción/repro steps
2. Relaciones `AttachedFile` del work item
3. Adjuntos de test results vinculados via `TcmResult` (vstfs con separador `.`)

El endpoint de descarga de adjuntos de test result es:
`/_apis/test/Runs/{runId}/Results/{resultId}/Attachments/{attachmentId}`

### Agrupación de bugs recurrentes
- **Primario**: exact-match de prefijo (texto antes del primer ` - ` si tiene más de 2 chars)
- **Fallback**: similitud Jaccard ≥ 0.5 entre títulos tokenizados
- Los grupos que aparecen en 2 o más waves reciben un color de `PATTERN_PALETTE`

## Variables de entorno

No se usan variables de entorno. La configuración (organización, proyecto, PAT) se almacena en `localStorage`.
