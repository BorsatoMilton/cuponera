# Compre Local v3 (Rosario)

Web app mobile-first de cupones geolocalizados para comercios de Rosario y alrededores, lista para correr sin vulnerabilidades (`npm audit` limpio), sin Turbopack y con mapa 2D minimalista estilo Zonaprop.

## Stack técnico

- **Frontend + API:** Next.js 16.4.6 (Webpack, sin Turbopack) + React 19 + TypeScript + Tailwind CSS + Lucide Icons
- **Mapa vectorial 2D plano:** MapLibre GL JS 5.24.1 + OpenFreeMap Positron (100% gratuito, apto uso comercial, sin API key ni edificios 3D)
- **Base de datos:** PostgreSQL 16 + PostGIS 3.4 + Adminer (en Docker)

## Cómo ejecutarlo desde cero

1. Asegurate de tener **Docker Desktop** abierto.
2. Si tenías una versión anterior en tu carpeta, reemplazá los archivos y limpiá contenedores/caché viejos:

```powershell
docker compose down -v
Remove-Item -Recurse -Force .next, node_modules -ErrorAction SilentlyContinue
```

3. Levantá todo con Docker:

```powershell
docker compose up --build
```

4. (Recomendado para VS Code y para auditar localmente) En otra terminal dentro de la misma carpeta:

```powershell
npm install
npm audit
```

5. Abrí en tu navegador:
   - **App:** `http://localhost:3000`
   - **Adminer (PostgreSQL visual):** `http://localhost:8080` (`db` / `postgres` / `compre_local_dev` / `compre_local`)

## Credenciales de prueba (Extranet Comercio)

- **Email:** `brasa@demo.com`
- **Contraseña (panel completo):** `demo1234`
- **PIN de caja (solo validación):** `1234`
