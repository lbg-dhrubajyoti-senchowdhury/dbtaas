<p align="center">
  <img src="https://img.shields.io/badge/dbt-as--a--Service-006a4d?style=for-the-badge&logo=dbt&logoColor=white" alt="dbtaaS"/>
</p>

<h1 align="center">🚀 dbtaaS — dbt as a Service</h1>

<p align="center">
  <strong>No-code SQL + Jinja execution platform for data engineers</strong><br/>
  Skip the development phase — write queries, add macros, and execute directly against BigQuery or locally via DuckDB.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white" alt="Python"/>
  <img src="https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white" alt="FastAPI"/>
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React"/>
  <img src="https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/DuckDB-local-FFC107?logo=duckdb&logoColor=black" alt="DuckDB"/>
  <img src="https://img.shields.io/badge/BigQuery-production-4285F4?logo=googlebigquery&logoColor=white" alt="BigQuery"/>
  <img src="https://img.shields.io/badge/GCP-Cloud%20Run-4285F4?logo=googlecloud&logoColor=white" alt="GCP"/>
</p>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Architecture](#-architecture)
- [Quick Start (Local)](#-quick-start-local)
- [Configuration](#-configuration)
- [Usage Guide](#-usage-guide)
- [API Reference](#-api-reference)
- [Deploy to GCP (Cloud Run)](#-deploy-to-gcp-cloud-run)
- [Deploy to GKE (Kubernetes)](#-deploy-to-gke-kubernetes)
- [Project Structure](#-project-structure)
- [Tech Stack](#-tech-stack)
- [Contributing](#-contributing)

---

## 🎯 Overview

**dbtaaS** is a self-service platform that enables data engineers to:

- ✍️ Write SQL with full **Jinja2 templating** support (`{{ ref() }}`, `{{ source() }}`, `{{ var() }}`, custom macros)
- 🧪 **Test locally** against DuckDB with mock data — no BigQuery costs
- 🚀 **Execute against BigQuery** in production with one click
- 📂 **Browse existing dbt projects** — explore models, macros, sources, and tests
- 📥 **Import projects** from any filesystem path
- 🔧 **Create mock tables** with a visual schema editor and smart data generator

> Think of it as a "Jupyter for dbt" — an interactive playground where analysts and engineers can prototype, validate, and execute dbt queries without needing a full dbt project setup.

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🖊️ **Monaco SQL Editor** | VS Code-quality editor with syntax highlighting, autocomplete |
| 🔄 **Jinja Compilation** | Real-time compilation with `ref()`, `source()`, `var()`, `is_incremental()` |
| 🧪 **Local Execution (DuckDB)** | Run queries against in-memory DuckDB — instant feedback, zero cost |
| ☁️ **BigQuery Execution** | Execute compiled SQL directly against BigQuery |
| 📊 **Results Viewer** | Tabular results with timing, row counts, and SQL preview |
| 🗂️ **Project Explorer** | Full file tree browser for any dbt project |
| 📥 **Project Import** | Import existing dbt projects from anywhere on disk |
| 🏗️ **Project Creation** | Scaffold new dbt projects with proper directory structure |
| 🧱 **Mock Table Editor** | Visual schema designer + spreadsheet-style data grid |
| 🎲 **Smart Data Generator** | Auto-generates realistic test data based on column name patterns |
| 🎨 **Custom Macros** | Create, store, and reuse Jinja macros across sessions |
| 💾 **Persistent State** | Mock tables and macros saved to localStorage / registry |

---

## 🏗️ Architecture

```mermaid
graph TB
    subgraph Frontend ["🖥️ Frontend - React + Vite"]
        UI[Monaco Editor + UI]
        MC[Mock Table Editor]
        FE[File Explorer]
    end

    subgraph Backend ["⚙️ Backend - FastAPI"]
        API[REST API]
        JC[Jinja Compiler]
        TR[BQ-to-DuckDB Transpiler]
        DK[DuckDB Executor]
        PM[Project Manager]
    end

    subgraph Storage ["💾 Storage"]
        LS[localStorage]
        REG[Registry JSON]
        FS[Filesystem]
    end

    subgraph External ["☁️ External"]
        BQ[Google BigQuery]
    end

    UI -->|SQL + Macros| API
    MC -->|Mock Tables| DK
    FE -->|File Ops| PM
    API --> JC
    JC -->|Compiled SQL| TR
    TR -->|DuckDB SQL| DK
    JC -->|BigQuery SQL| BQ
    PM --> FS
    UI --> LS
    PM --> REG
```

### Data Flow

```
User writes SQL + Jinja
        │
        ▼
┌─────────────────────┐
│  Jinja2 Compiler    │  ← resolves ref(), source(), var(), macros
└─────────┬───────────┘
          │
    ┌─────┴─────┐
    │           │
    ▼           ▼
┌────────┐  ┌────────────────┐
│ Run BQ │  │ Run Local      │
│        │  │                │
│ Direct │  │ BQ→DuckDB      │
│ execute│  │ Transpiler     │
│ on GCP │  │ (18 rules)     │
└────────┘  │       │        │
            │       ▼        │
            │ DuckDB Engine  │
            │ + Mock Tables  │
            └────────────────┘
```

---

## 🚀 Quick Start (Local)

### Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Python | 3.11+ | Backend runtime |
| Node.js | 18+ | Frontend build |
| npm | 9+ | Package management |
| Git | 2.x | Version control |

### 1. Clone the Repository

```bash
git clone https://github.com/lbg-dhrubajyoti-senchowdhury/dbtaas.git
cd dbtaas
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate (Windows PowerShell)
.venv\Scripts\Activate.ps1
# Activate (Linux/Mac)
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Install DuckDB + pandas for local execution
pip install duckdb pandas

# (Optional) Configure environment
cp .env.example .env
# Edit .env with your GCP project details
```

### 3. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

### 4. Start the Application

Open two terminals:

```bash
# Terminal 1 — Backend (from backend/)
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend (from frontend/)
npm run dev
```

### 5. Open in Browser

Navigate to **http://localhost:5173** — the frontend proxies API calls to the backend automatically.

---

## ⚙️ Configuration

### Environment Variables (`.env`)

Create `backend/.env`:

```env
# Application
APP_NAME=dbtaaS
DEBUG=true

# Google BigQuery (for production execution)
DEFAULT_BQ_PROJECT=your-gcp-project-id
DEFAULT_BQ_DATASET=dbt_dev
DEFAULT_BQ_LOCATION=europe-west2

# Redis (optional, for Celery async tasks)
REDIS_URL=redis://localhost:6379/0

# Project discovery directory
PROJECTS_DIR=C:\Users\YourUser\Workspace

# Frontend URL (CORS)
FRONTEND_URL=http://localhost:5173
```

### BigQuery Authentication (for Run on BQ)

```bash
# Option 1: Application Default Credentials
gcloud auth application-default login

# Option 2: Service Account Key
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
```

> **Note:** BigQuery auth is only needed for "Run on BigQuery". Local execution via DuckDB requires no cloud credentials.

---

## 📖 Usage Guide

### Writing & Running SQL

1. **Write SQL** in the Monaco editor (left panel)
2. **Add Jinja** — use `{{ ref('model') }}`, `{{ source('schema', 'table') }}`, `{% macro ... %}`
3. Click **▶ Compile** to see the rendered SQL
4. Click **🧪 Run Local** to execute against DuckDB with mock data
5. Click **▶ Run BQ** to execute against BigQuery (requires auth)

### Creating Mock Tables

1. In the right panel, click **+ New** under Mock Data
2. **Define schema** — add columns with names and types (string, integer, decimal, boolean, date, timestamp)
3. **Add data** — type directly in the spreadsheet grid, or click **🪄 Generate 5 rows** for smart auto-generation
4. **Save** — the table is registered for local execution

> **Smart Data Generator** recognises column name patterns:
> - `*_id` → `ID_0001`, `*party_id` → `P000001`
> - `*first_name*` → realistic first names
> - `*email*` → `alice@example.com`
> - `*postcode*` → `EC1A 1AB`
> - `*amount*` / `*balance*` → realistic decimals

### Browsing Projects

1. Select a project from the **toolbar dropdown**
2. Switch to the **Explorer tab** in the sidebar
3. Click any file to open it in the **File Viewer** (slide-over panel)
4. `.sql` files can be **loaded into the main editor** with one click
5. Edit and **save** files directly (Ctrl+S)

### Importing Projects

1. Click **📥 Import** in the toolbar
2. Enter the **absolute path** to any dbt project (must contain `dbt_project.yml`)
3. The project appears in the dropdown and persists across sessions

---

## 📡 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/compile/` | Compile SQL + Jinja → rendered SQL |
| `POST` | `/api/execute/` | Execute against BigQuery |
| `POST` | `/api/local/` | Execute locally via DuckDB |
| `GET` | `/api/projects/` | List all discovered + imported projects |
| `POST` | `/api/projects/` | Create a new dbt project |
| `POST` | `/api/projects/import` | Import an existing project |
| `DELETE` | `/api/projects/import?path=...` | Remove imported project |
| `GET` | `/api/projects/{id}` | Get project details |
| `GET` | `/api/projects/{id}/files` | Get project file tree |
| `GET` | `/api/projects/{id}/file?path=...` | Get file content |
| `PUT` | `/api/projects/{id}/file` | Save file content |
| `GET` | `/api/projects/{id}/macros` | List project macros |
| `GET` | `/api/projects/{id}/sources` | List project sources |
| `GET` | `/api/macros/` | List user macros |
| `POST` | `/api/macros/` | Create user macro |
| `DELETE` | `/api/macros/{name}` | Delete user macro |

### Example: Compile SQL

```bash
curl -X POST http://localhost:8000/api/compile/ \
  -H "Content-Type: application/json" \
  -d '{
    "sql": "SELECT * FROM {{ source(\"my_schema\", \"my_table\") }} WHERE date > CURRENT_DATE()",
    "macros": []
  }'
```

### Example: Run Locally

```bash
curl -X POST http://localhost:8000/api/local/ \
  -H "Content-Type: application/json" \
  -d '{
    "sql": "SELECT * FROM {{ source(\"schema\", \"table\") }}",
    "macros": [],
    "mock_tables": [
      {
        "alias": "schema__table",
        "rows": "[{\"id\": 1, \"name\": \"Alice\"}, {\"id\": 2, \"name\": \"Bob\"}]"
      }
    ]
  }'
```

---

## ☁️ Deploy to GCP (Cloud Run)

### Prerequisites

- `gcloud` CLI installed and authenticated
- Docker installed
- GCP project with BigQuery and Cloud Run APIs enabled

### 1. Create Dockerfiles

**`backend/Dockerfile`**:

```dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt duckdb pandas

COPY app/ ./app/

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**`frontend/Dockerfile`**:

```dockerfile
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

**`frontend/nginx.conf`**:

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location /api/ {
        proxy_pass http://backend:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### 2. Build & Push Images

```bash
# Set variables
export PROJECT_ID=your-gcp-project
export REGION=europe-west2

# Backend
cd backend
gcloud builds submit --tag gcr.io/$PROJECT_ID/dbtaas-backend
cd ..

# Frontend
cd frontend
gcloud builds submit --tag gcr.io/$PROJECT_ID/dbtaas-frontend
cd ..
```

### 3. Deploy to Cloud Run

```bash
# Deploy backend
gcloud run deploy dbtaas-backend \
  --image gcr.io/$PROJECT_ID/dbtaas-backend \
  --region $REGION \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars "DEFAULT_BQ_PROJECT=$PROJECT_ID,DEFAULT_BQ_DATASET=dbt_dev,DEFAULT_BQ_LOCATION=$REGION" \
  --memory 1Gi \
  --cpu 2

# Get backend URL
BACKEND_URL=$(gcloud run services describe dbtaas-backend --region $REGION --format 'value(status.url)')

# Deploy frontend (update nginx.conf proxy_pass to $BACKEND_URL)
gcloud run deploy dbtaas-frontend \
  --image gcr.io/$PROJECT_ID/dbtaas-frontend \
  --region $REGION \
  --platform managed \
  --allow-unauthenticated \
  --memory 256Mi
```

### 4. Service Account Permissions

```bash
# Grant BigQuery access to the Cloud Run service account
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:$PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/bigquery.dataEditor"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:$PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/bigquery.jobUser"
```

---

## 🐳 Deploy to GKE (Kubernetes)

### Deployment Manifest

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: dbtaas
  labels:
    app: dbtaas
spec:
  replicas: 2
  selector:
    matchLabels:
      app: dbtaas
  template:
    metadata:
      labels:
        app: dbtaas
    spec:
      containers:
        - name: backend
          image: gcr.io/YOUR_PROJECT/dbtaas-backend:latest
          ports:
            - containerPort: 8000
          env:
            - name: DEFAULT_BQ_PROJECT
              value: "your-project-id"
            - name: DEFAULT_BQ_DATASET
              value: "dbt_dev"
          resources:
            requests:
              memory: "512Mi"
              cpu: "500m"
            limits:
              memory: "1Gi"
              cpu: "1000m"
        - name: frontend
          image: gcr.io/YOUR_PROJECT/dbtaas-frontend:latest
          ports:
            - containerPort: 80
          resources:
            requests:
              memory: "128Mi"
              cpu: "100m"
---
apiVersion: v1
kind: Service
metadata:
  name: dbtaas-service
spec:
  type: LoadBalancer
  selector:
    app: dbtaas
  ports:
    - name: http
      port: 80
      targetPort: 80
    - name: api
      port: 8000
      targetPort: 8000
```

```bash
kubectl apply -f k8s/deployment.yaml
```

---

## 📁 Project Structure

```
dbtaas/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── compile.py          # POST /api/compile
│   │   │   ├── execute.py          # POST /api/execute (BigQuery)
│   │   │   ├── local_execute.py    # POST /api/local (DuckDB)
│   │   │   ├── macros.py           # CRUD /api/macros
│   │   │   └── projects.py         # CRUD /api/projects + file ops
│   │   ├── services/
│   │   │   ├── jinja_compiler.py   # Jinja2 SQL compiler with dbt globals
│   │   │   ├── bq_to_duckdb.py     # BigQuery → DuckDB SQL transpiler
│   │   │   ├── duckdb_executor.py  # Local execution engine
│   │   │   ├── dbt_executor.py     # BigQuery execution via dbt
│   │   │   └── project_manager.py  # Project discovery, import, file browse
│   │   ├── models/                 # Pydantic request/response models
│   │   ├── config.py              # App settings (env vars)
│   │   └── main.py               # FastAPI app entry point
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── SqlEditor.tsx       # Monaco SQL editor
│   │   │   ├── Toolbar.tsx         # Navbar with actions
│   │   │   ├── Sidebar.tsx         # Explorer + Context tabs
│   │   │   ├── FileTree.tsx        # Collapsible file tree
│   │   │   ├── FileViewerModal.tsx # File viewer/editor slide-over
│   │   │   ├── ResultsPanel.tsx    # Query results display
│   │   │   ├── MockDataPanel.tsx   # Mock tables list (cards)
│   │   │   └── MockTableEditor.tsx # Visual schema + data grid editor
│   │   ├── api/
│   │   │   └── client.ts          # Axios API client
│   │   ├── App.tsx                # Main application
│   │   ├── main.tsx               # React entry point
│   │   └── index.css              # Global styles + LBG theme
│   ├── tailwind.config.js         # Custom design system colours
│   ├── vite.config.ts             # Vite + proxy config
│   ├── tsconfig.json
│   └── package.json
└── README.md
```

---

## 🛠️ Tech Stack

### Backend

| Technology | Purpose |
|-----------|---------|
| **FastAPI** | High-performance async REST API |
| **Jinja2** | SQL template compilation (dbt-compatible) |
| **DuckDB** | In-memory analytics engine for local execution |
| **dbt-core** | dbt project parsing and BigQuery execution |
| **Pydantic** | Request validation and settings management |
| **Uvicorn** | ASGI server with hot-reload |

### Frontend

| Technology | Purpose |
|-----------|---------|
| **React 18** | UI framework |
| **TypeScript** | Type safety |
| **Vite** | Fast bundler + HMR |
| **Monaco Editor** | VS Code-grade SQL editing |
| **TanStack Query** | Server state management |
| **TailwindCSS** | Utility-first styling with custom theme |
| **Lucide React** | Consistent icon system |

### BigQuery → DuckDB Transpiler

The transpiler handles **18 SQL translation rules** to run BigQuery SQL locally:

| BigQuery | DuckDB Equivalent |
|----------|-------------------|
| `REGEXP_CONTAINS(x, r'...')` | `regexp_matches(x, '...')` |
| `DATE_DIFF(a, b, UNIT)` | `date_diff('unit', b, a)` |
| `FORMAT_DATE('%Y%m%d', d)` | `strftime(d, '%Y%m%d')` |
| `PARSE_DATE('%Y%m%d', s)` | `strptime(s, '%Y%m%d')::DATE` |
| `SAFE.CAST(x AS T)` | `TRY_CAST(x AS T)` |
| `STARTS_WITH(a, b)` | `starts_with(a, b)` |
| `IF(cond, a, b)` | `CASE WHEN cond THEN a ELSE b END` |
| `IFNULL(a, b)` | `COALESCE(a, b)` |
| `STRING_AGG(...)` | `string_agg(...)` |
| Raw strings `r'...'` | Regular `'...'` |
| Backtick refs `` `p.d.t` `` | Unquoted `p.d.t` |

---

## 🧪 Testing Locally

### Run Backend Tests

```bash
cd backend
pip install pytest httpx
pytest tests/ -v
```

### Run Frontend Type Check

```bash
cd frontend
npx tsc --noEmit
```

### Run Frontend Dev Server

```bash
cd frontend
npm run dev
```

### End-to-End Test (curl)

```bash
# Health check
curl http://localhost:8000/health

# Compile
curl -X POST http://localhost:8000/api/compile/ \
  -H "Content-Type: application/json" \
  -d '{"sql": "SELECT 1 + 1 as result", "macros": []}'

# Run local
curl -X POST http://localhost:8000/api/local/ \
  -H "Content-Type: application/json" \
  -d '{"sql": "SELECT 1 + 1 as result", "macros": [], "mock_tables": []}'
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -m "feat: add my feature"`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

### Code Style

- **Backend:** Python 3.11+, type hints, PEP 8
- **Frontend:** TypeScript strict mode, functional React components, TailwindCSS

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

<p align="center">
  <strong>Built with ❤️ for data engineers who want to move fast</strong><br/>
  <sub>dbtaaS — Because data engineers shouldn't need a full dbt project just to test a query</sub>
</p>
