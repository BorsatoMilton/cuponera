# Compre Local (Rosario)

Web app mobile-first de cupones geolocalizados para comercios de Rosario y alrededores, con extranet autogestionable, construida con **Next.js + Tailwind CSS + Leaflet + PostgreSQL/PostGIS + Docker**.

## Cómo ejecutarlo

1. Asegurate de tener **Docker Desktop** corriendo.
2. En la carpeta raíz del proyecto ejecutá:

```bash
docker compose up --build
```

3. Abrí en tu navegador:
   - **App (Vista Usuario y Vista Comercio):** `http://localhost:3000`
   - **Adminer (PostgreSQL visual):** `http://localhost:8080`
     - Sistema: `PostgreSQL` | Servidor: `db` | Usuario: `postgres` | Clave: `compre_local_dev` | Base: `compre_local`

## Credenciales de prueba (Extranet Comercio)

- **Email:** `brasa@demo.com`
- **Contraseña (panel completo):** `demo1234`
- **PIN de caja (solo validación):** `1234`

## Supuestos y pendientes para producción

- **Verificación de teléfono (OTP):** en desarrollo local el código de 6 dígitos se imprime en consola del servidor y se muestra en un aviso de prueba para validar el flujo sin pagar proveedor SMS/WhatsApp. Para producción, conectar Twilio o WhatsApp Cloud API en `src/app/api/auth/solicitar-codigo/route.ts`.
- **Escaneo QR con cámara en caja:** el flujo de validación por código manual está 100% operativo; el lector de cámara es opcional y puede sumarse con `html5-qrcode`.
- **Secretos y HTTPS:** cambiar `SESSION_SECRET` y credenciales de PostgreSQL en `.env` antes de desplegar.
