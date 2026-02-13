# 🔧 Repair Tracker - Guía de Instalación

## Requisitos del Sistema

| Software | Versión requerida | Verificar con |
|----------|------------------|---------------|
| **macOS** | Sequoia 15.x ✅ | `sw_vers` |
| **Node.js** | 18.x, 20.x, o 22.x | `node --version` |
| **npm** | 10.x+ | `npm --version` |

> ⚠️ **NO se necesitan Xcode Command Line Tools** - esta app no tiene dependencias nativas.

---

## Instalación Paso a Paso

### 1. Verificar Node.js
```bash
node --version
# Debe mostrar v18.x, v20.x, o v22.x
```

Si no tienes Node.js o quieres cambiar versión:
```bash
# Si usas nvm (ya lo tienes instalado):
nvm install 20
nvm use 20
```

### 2. Crear el proyecto
```bash
# Ir a tu carpeta de proyectos
cd ~/Documents

# Crear carpeta del proyecto
mkdir repair-tracker
cd repair-tracker
```

### 3. Copiar archivos del proyecto
Copia todos los archivos que te proporcioné en la estructura correcta:

```
repair-tracker/
├── package.json
├── vite.config.js
├── index.html
├── server/
│   ├── index.js          # API Express
│   └── database.js       # SQLite con sql.js (WASM)
├── src/
│   ├── main.jsx          # Entry point React
│   ├── App.jsx           # Router principal
│   ├── api.js            # Funciones API
│   ├── styles.css         # Estilos
│   └── pages/
│       ├── RepairList.jsx    # Lista de reparaciones
│       ├── RepairDetail.jsx  # Detalle + pasos/mediciones/componentes
│       └── NewRepair.jsx     # Crear nueva reparación
└── data/                 # ← Se crea automáticamente
    └── repairs.db        # ← Base de datos SQLite
```

### 4. Instalar dependencias
```bash
npm install
```

> ✅ Esto debe completarse **sin errores de compilación** porque no hay dependencias nativas.
> Solo verás warnings de deprecación (son normales y no afectan nada).

### 5. Iniciar la app
```bash
npm run dev
```

Verás algo como:
```
[0] 🔧 Repair Tracker API running at http://localhost:3001
[0] 📁 Database stored in ./data/repairs.db
[1]   VITE v5.4.x  ready in xxxms
[1]   ➜  Local:   http://localhost:5173/
```

### 6. Abrir en el navegador
```
http://localhost:5173
```

---

## ¿Qué puedes hacer en la app?

### Dashboard
- Ver todas tus reparaciones (activas, pausadas, completadas)
- Filtrar por estado
- Buscar por título, modelo o cliente

### Crear reparación
- Título, modelo del equipo, número de serie, cliente
- Descripción del problema/síntomas

### Detalle de reparación
- **Pasos**: Registra cada acción realizada (tipo: acción, medición, observación, prueba)
- **Mediciones**: Guarda voltajes, resistencias, temperaturas con valores esperados
- **Componentes**: Lista de componentes revisados/reemplazados/removidos
- Cambiar estado: Activa → Pausada → Completada
- Editar datos de la reparación

### Persistencia
- Todo se guarda en `data/repairs.db` (archivo SQLite local)
- La base de datos persiste entre reinicios
- Puedes hacer backup copiando el archivo `repairs.db`

---

## Solución de problemas

### "npm install falla"
```bash
# Limpiar caché
rm -rf node_modules package-lock.json
npm install
```

### "Puerto en uso"
```bash
# Si el puerto 3001 o 5173 está en uso:
lsof -i :3001
kill -9 <PID>
```

### "Cannot find module"
```bash
# Verifica que estés en la carpeta correcta
pwd
# Debe mostrar: .../repair-tracker

# Reinstalar
npm install
```

---

## Stack Técnico

| Capa | Tecnología | Por qué |
|------|-----------|---------|
| Frontend | React 18 + Vite | Rápido, moderno, hot reload |
| Routing | React Router 6 | Navegación SPA |
| Backend | Express 4 | API REST simple |
| Base de datos | sql.js (SQLite WASM) | **Sin compilación nativa**, portable |
| Iconos | Lucide React | Ligero, bonito |

### ¿Por qué sql.js en vez de better-sqlite3?
`better-sqlite3` requiere compilar código C++ con node-gyp, lo que necesita Xcode Command Line Tools actualizados y puede fallar con incompatibilidades del SDK (como los errores que viste). `sql.js` es SQLite compilado a WebAssembly — funciona en cualquier sistema sin compilación.

---

## Próximos pasos (Iteración 1)

Cuando el MVP esté funcionando, las siguientes features a agregar serán:
- 📸 Fotos/capturas asociadas a pasos
- 📋 Plantillas de reparación reutilizables
- 🏷️ Tags/etiquetas para organizar
- 📊 Dashboard con estadísticas básicas
