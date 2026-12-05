# Cirrus OXA (N56RR) - Bitácora y Agenda

## Arquitectura y Guía Rápida de Despliegue

    PWA (React + Tailwind, GitHub Pages)
        |  GET: estado   POST: acciones (JSON)
    Google Apps Script (apps-script/Code.gs)
        |-- Pestaña "Bitácora de Vuelo" (su tabla actual, columnas A-F o donde esté "Fecha")
        |-- Pestaña oculta "App_State" (viajes, bloqueos, configuración)
        |-- "Historial_Periodos" y "Historial_Vuelos" (al cerrar un periodo)
        '-- CallMeBot -> WhatsApp

### 0. Probar sin conectar nada
    npm install
    npm run dev
Con `APPS_SCRIPT_URL` vacío corre en modo demostración. PIN: 2026.

### 1. CallMeBot (cada persona que recibirá avisos)
1. Siga las instrucciones vigentes en https://www.callmebot.com/blog/free-api-whatsapp-messages/ para activar su número y recibir su apikey.
2. En `Code.gs`, llene `WHATSAPP_RECIPIENTS`: `{ phone: '521...', apikey: '...' }` (una línea por persona).
CallMeBot es un servicio externo gratuito: el texto del aviso (usuario, ruta, horarios) pasa por sus servidores.

### 2. Google Apps Script
1. Haga una COPIA de su hoja y pruebe primero ahí.
2. En la hoja: Extensiones > Apps Script. Pegue `apps-script/Code.gs`.
3. Cambie `PILOT_PIN`. Verifique `LOG_SHEET_NAME`.
4. Configuración del proyecto: use la misma zona horaria que la hoja.
5. Ejecute `probarWhatsApp` una vez y autorice los permisos.
6. Implementar > Nueva implementación > Aplicación web. Ejecutar como: Yo. Acceso: Cualquier usuario.
7. Copie la URL que termina en `/exec`.
Al editar el código después: Implementar > Administrar implementaciones > Editar > Nueva versión.

### 3. Publicar en GitHub Pages
1. Pegue la URL en `src/config.js` (`APPS_SCRIPT_URL`). Sin ella se publica el modo demostración.
2. Cree un repositorio y suba el CONTENIDO de esta carpeta a la rama `main`
   (`package.json` debe quedar en la raíz, incluida la carpeta oculta `.github`).
3. En el repositorio: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
4. En Actions, abra "Publicar en GitHub Pages" y ejecute Run workflow si no corrió solo.
5. En iPhone/iPad: abra el enlace en Safari > Compartir > Agregar a pantalla de inicio.

Con GitHub Free el repositorio debe ser público, y el sitio es público en cualquier caso.
La URL `/exec` queda visible en el sitio publicado: cualquiera que lo encuentre puede ver, reservar y cancelar.
Nunca suba a GitHub un `Code.gs` con su PIN, teléfonos o apikeys reales: esos valores se capturan
solo en el editor de Apps Script.

### 4. Primer uso
En Modo Piloto capture el TTAF real y la meta del periodo. Las horas que ya estén en la bitácora
cuentan como periodo actual y ya van incluidas en el TTAF que capture.

## Reglas de funcionamiento
- No se permiten reservas encimadas con otro vuelo o con un bloqueo.
- Los tiempos se guardan como hora local capturada, sin conversión de zona horaria.
- "Cerrar y Reiniciar Periodo" copia los tramos volados al historial y los quita de la bitácora. Los pendientes se quedan.
- Un viaje con horas ya registradas solo se modifica desde Modo Piloto.
- Cada tramo se identifica con una nota en la celda de Fecha (`ID:...`). No la borre.
- Si su hoja tiene fórmulas de totales, confirme que su rango incluya las filas nuevas.
- Sin conexión se ve la última información descargada; para guardar se requiere internet.

## Seguridad (léalo antes de compartir)
- El PIN se valida en el servidor y se bloquea 10 minutos tras 5 errores (bloqueo global).
- Ver, reservar, editar y cancelar NO piden contraseña: quien tenga el enlace de la app o la URL
  `/exec` puede hacerlo. Comparta ambos solo con los propietarios y la tripulación.
- Teléfonos y apikeys viven únicamente en `Code.gs`.

## Datos de aeropuertos
`src/data/airports.json`: OurAirports (dominio público), México y EE. UU., con pista pavimentada
de 3,000 ft o más y código de 4 letras. No distingue uso privado ni militar: verifique la operación
de cada destino. Para regenerar:
`python3 scripts/build_airports.py airports.csv runways.csv`
