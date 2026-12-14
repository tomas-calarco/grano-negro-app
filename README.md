# Grano Negro App

App de pedidos para **Grano Negro**, una cafetería de especialidad **inventada** (pieza de portafolio). Es la versión app de la landing [grano-negro](https://github.com/tomas-calarco/grano-negro).

> Proyecto de demostración: el negocio, los precios y las cuentas son inventados (`PLACEHOLDER`).

## Partes

| Carpeta | Qué es | Tecnología |
|---|---|---|
| `app/` | App del **cliente** y del **repartidor** (según con quién entres). Celular y web. | React Native + Expo (Expo Router) |
| `panel/` | Panel web del **local**. | React + Vite |
| `back/` | API, login y base de datos. | Node + Express + Prisma + Postgres |

El diseño está en [`DESIGN.md`](DESIGN.md).

## Cuentas demo

Son públicas a propósito, para que cualquiera pueda probar la demo. No son contraseñas reales.

| Rol | Email | Contraseña | Dónde entra |
|---|---|---|---|
| Cliente | `cliente@grano-negro.test` | `demo1234` | app |
| Repartidor | `repartidor@grano-negro.test` | `demo1234` | app |
| Repartidora | `repartidora@grano-negro.test` | `demo1234` | app |
| Local | `local@grano-negro.test` | `demo1234` | panel |

## Correrlo en tu compu

Necesitás Node 22 o más nuevo. En Windows con PowerShell usá `npm.cmd` y `npx.cmd`.

1. **Back**
   ```bash
   cd back
   npm install
   cp .env.example .env        # y completá los valores
   npm run db:dev              # base Postgres local (o usá la URL de Neon en el .env)
   npm run db:migrate          # crea las tablas
   npm run db:seed             # carga la carta y las cuentas demo
   npm run dev                 # API en http://localhost:3001
   ```
2. **Panel**
   ```bash
   cd panel
   npm install
   cp .env.example .env
   npm run dev                 # http://localhost:5173
   ```
3. **App**
   ```bash
   cd app
   npm install
   cp .env.example .env
   npx expo start --web        # http://localhost:8081
   ```
   Para verla en el celular, instalá Expo Go, poné la IP de tu compu en `app/.env` y escaneá el QR de `npx expo start`.

## Seguridad

- Las contraseñas se guardan con hash (bcrypt) y la sesión es un token JWT firmado por el servidor.
- Cada pedido a la API se valida en el servidor: cada rol solo ve lo suyo.
- Las claves van en `.env` (no se suben). En el repo solo están los `.env.example` sin valores.

Diseño y desarrollo: Tomás Calarco.
