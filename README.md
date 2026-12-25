# PrestaMeDios — Frontend

Aplicación web del sistema de préstamos de equipamiento y reservas de espacios del **Laboratorio de Medios Audiovisuales (LMA)** del ICSE — Universidad Nacional de Tierra del Fuego (UNTDF), sedes **Ushuaia** y **Río Grande**.

| | |
| --- | --- |
| **Requisitos (ERS IEEE 830)** | [`docs/ERS.md` en el repositorio de documentación](https://github.com/PrestaMeDios-org/Docs-PrestaMeDios/blob/main/docs/ERS.md) |
| **API** | [`Backend-PrestaMeDios`](https://github.com/PrestaMeDios-org/Backend-PrestaMeDios) · contrato en `http://localhost:8000/docs` |
| **Stack** | React 19 · TypeScript 5 (strict) · Vite · Tailwind CSS 4 |

---

## Contenido

1. [Requisitos previos](#requisitos-previos)
2. [Instalación y puesta en marcha](#instalación-y-puesta-en-marcha)
   - [Imagen de producción](#imagen-de-producción)
3. [Variables de entorno](#variables-de-entorno)
4. [Scripts](#scripts)
5. [Arquitectura y estructura](#arquitectura-y-estructura)
6. [Convenciones](#convenciones)
7. [Integración con el backend](#integración-con-el-backend)
8. [Flujo de trabajo](#flujo-de-trabajo)
9. [Equipo](#equipo)

---

## Requisitos previos

- **Node.js 20 o superior** (validado con 22 LTS) y npm.
- El **backend** corriendo en `http://localhost:8000` para las funciones conectadas a la API (ver su README).

---

## Instalación y puesta en marcha

```bash
npm install
cp .env.example .env.local     # opcional: ajustar la URL del backend
npm run dev                    # http://localhost:8443
```

El servidor de desarrollo escucha en el puerto **8443**, que es el origen permitido por defecto en el CORS del backend.

### Imagen de producción

`Dockerfile` compila la app y la sirve con nginx (SPEC-11, Fase A). nginx también reenvía `/api/` y `/health` a la API, así que en producción el frontend y la API comparten el dominio y no hace falta CORS.

```bash
docker build -t prestamedios-web .
# Con la API del compose del backend levantada:
docker run --rm -p 8090:80 --network backend-prestamedios_default -e API_UPSTREAM=api:8000 prestamedios-web
```

- `VITE_API_URL` es un argumento de build y va **vacío** por defecto: la app llama a `/api/v1/…` en el mismo origen. La misma imagen sirve para cualquier dominio.
- `API_UPSTREAM` (al correr) es la dirección de la API vista desde nginx; por defecto `api:8000`.
- `index.html` se sirve sin caché y `assets/` con caché larga, así una versión nueva se ve al recargar.
- La configuración está en `nginx.conf` (plantilla: nginx reemplaza `${API_UPSTREAM}` al arrancar).

Para desarrollar se sigue usando `npm run dev`.

---

## Variables de entorno

Vite expone al cliente sólo las variables con prefijo `VITE_`. Se definen en `.env.local` (no versionado); ver [`.env.example`](.env.example).

| Variable | Default | Descripción |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8000` | URL base del backend (sin `/api/v1`) |
| `VITE_SPACES_API_URL` | `${VITE_API_URL}/api/v1/spaces` | Opcional: URL completa del módulo de espacios |
| `PORT` | `8443` | Puerto del servidor de desarrollo |

> No guardar secretos en variables `VITE_*`: terminan incluidas en el bundle público.

---

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Sirve el build de producción localmente |
| `npm run format` | Formatea el código con `oxfmt` |
| `npm run typecheck` | Chequeo de tipos (TypeScript strict) |
| `npm test` | Tests unitarios (Vitest) |

---

## Arquitectura y estructura

Organización **por funcionalidad (feature-first)**: cada dominio del negocio agrupa sus pantallas, componentes, servicios HTTP y tipos, en paralelo a los módulos del backend.

```text
src/
├── App.tsx                     # shell: tema, layout y selección de pantalla
├── main.tsx                    # punto de entrada
├── theme.ts                    # paletas claro/oscuro y ThemeCtx
├── types.ts                    # tipos compartidos de la app (roles de UI, pantallas)
├── lib/api.ts                  # cliente HTTP compartido: token, errores, sesión expirada
├── components/
│   ├── layout/                 # MainLayout, Navbar, Sidebar
│   └── ui/                     # Button, Input, Badge, Form (campos, Card, Alert), iconos
└── features/
    ├── auth/                   # sesión, login, registro, cambio de contraseña (USR-01, USR-05)
    ├── users/                  # mi perfil y gestión de usuarios (USR-03, USR-04)
    ├── config/                 # parámetros globales y días no hábiles (GLO-03)
    ├── notes/                  # anotaciones de los administradores (GLO-05)
    ├── audit/                  # auditoría: movimientos del sistema (USR-08)
    ├── inventory/              # catálogo y control de stock (PRE-01, PRE-02, PRE-12, PRE-14, PRE-19)
    ├── spaces/                 # calendario y reservas de espacios (RES-01…RES-05)
    ├── notifications/          # Novedades: comunicados, portada y portal (NOV-01, NOV-02); campanita (NOV-04)
    └── loans/                  # préstamos (pendiente)
        ├── components/
        ├── pages/
        ├── services/           # cliente HTTP del dominio + mappers
        └── types/              # DTOs espejo del backend + view models
```

| Feature | Estado |
| --- | --- |
| `auth` | Login, registro, sesión persistente en la pestaña y cambio obligatorio de contraseña |
| `users` | Mi perfil; bandeja de aprobación, directorio, alta y edición de cuentas |
| `config` | Panel de parámetros con control de versión e historial. Pantalla "Días no hábiles" (`dias-no-habiles`), sólo administradores: feriados, asuetos y cierres por año, alta, anulación y, para el Superadministrador, carga anual con vista previa (SPEC-15). `obtenerDiasNoHabiles(sede, desde, hasta)` queda para los calendarios de otras pantallas |
| `audit` | Pantalla "Auditoría" (`admin-dashboard`), sólo administradores: movimientos del sistema con filtros por fecha, tipo y persona, la sede de la barra superior, "Cargar más" con cursor y "Exportar CSV". Avisa qué módulos todavía no aportan movimientos (SPEC-14 Fase C) |
| `inventory` | Conectado a la API: catálogo con búsqueda y filtros; para administradores, tabla de stock ordenable (`/admin-stock`) con unidades, estados (mantenimiento, baja), alta, edición y baja lógica. Estudiantes y docentes reciben una vista reducida. Ficha del equipo (`EquipmentDetailModal`) para todos los roles, con un mini-calendario de unidades libres por día (`GET …/equipamiento/{id}/disponibilidad`, un pedido por mes, ventana de 62 días, orientativo). Botón "Agregar al pedido": `CatalogPage` recibe `onAddToCart?: (eq: Equipment) => void` y sólo lo muestra a estudiantes y docentes; `inventory` no importa nada de `loans` y el cableado con el carrito está en `App.tsx` (SPEC-04 D-12). En Control de Stock, cada unidad tiene un botón "Historial" (quién la pidió y cuándo, con "Cargar más") y, al pasar una unidad a mantenimiento o baja con reservas aprobadas futuras, aparece un aviso persistente con las órdenes a resolver (SPEC-04 Fase C, PRE-12, PRE-17) |
| `spaces` | Calendario conectado a la API: reservas propias, aprobación y bloqueos |
| `notifications` | Pantalla "Novedades" (`news`) conectada a la API: comunicados de la sede más los globales, con paginación; los administradores publican, editan, archivan y reactivan (el Superadministrador elige sede o "Global"). Pestaña con la información del laboratorio y el horario leído de los parámetros globales. Fechas siempre en la zona del laboratorio. Cada comunicado puede tener portada (un color o una foto). **Campanita** en la barra superior (`NotificationBell`): número de no leídas que se actualiza cada 60 s (en pausa con la pestaña oculta), panel con las últimas 20, las críticas arriba y destacadas (se marcan al tocarlas) y "Marcar todas como leídas". La lógica de la consulta periódica está en `services/sondeo.ts` |
| `loans` | Pendiente |

---

## Convenciones

- **DTOs espejo:** los tipos de `features/<dominio>/types` reflejan 1:1 los esquemas Pydantic del backend, en `snake_case`.
- **Mappers:** `services/mappers.ts` convierte DTOs en modelos de vista (`camelCase`) que consumen los componentes.
- **Cliente HTTP:** usar `apiRequest()` de `src/lib/api.ts`, que agrega el token y lanza `ApiError` (`status`, `code`, `detail`, `campos` para los 422). No llamar a `fetch` directamente.
- **Sesión:** `useAuth()` / `useUsuario()` y `useSede()` (sede vista; elegible sólo por el Superadministrador). El token vive en `sessionStorage`: cerrar la pestaña cierra la sesión.
- **Roles:** los componentes reciben `role: "student" | "teacher" | "admin"`, derivado del rol real con `uiRole()`.
- **Tema:** colores desde `useC()` / `ThemeCtx` (`src/theme.ts`), nunca hardcodeados; soporte claro/oscuro (GLO-06).
- **Idioma:** textos de interfaz en español rioplatense; nombres de dominio en español, términos técnicos en inglés.
- **Tipado:** TypeScript `strict`; evitar `any` en código nuevo.

---

## Equipo

Proyecto académico de la asignatura **Laboratorio de Software** (UNTDF, curso 2026).

- Matías Araujo · Joaquín Eberle · Daniel Sardinas · Fabrizio Verdú · Facundo Zamora
- **Referente:** Natalia Ader — Laboratorio de Medios Audiovisuales, ICSE.
