# MyMoney 2.0 — instrucciones para cada sesión

App Android para que una pyme lleve ventas, gastos, pedidos, cobros y eventos de temporada hablándole al teléfono, con varias personas viendo los mismos números.

**Fuente de verdad:** `docs/requisitos.md` (análisis, alcance y fases) y `docs/preguntas.md` (preguntas abiertas). Si algo de aquí choca con esos documentos, ganan ellos; cada decisión nueva se anota allí, no en el chat. **Estado y siguiente paso:** `docs/handoff.md`.

**Roles:** Adrián es el product owner (decide producto y aspecto). Claude es el desarrollador senior (decide lo técnico y lo documenta). Responderle en español, corto.

## 1. Reglas no negociables

1. **Proyecto aparte.** Nunca modificar los repositorios `AdrianJMendez/MyMoney` ni `AdrianJMendez/Atomic`. Se puede leer y copiar código de MyMoney (parser de voz, tarjeta de captura, reportes, SQLite cifrada) como punto de partida.
2. **Alcance congelado** (requisitos, sección 11.1). Lo que está en “más adelante” no se construye. Una idea nueva va primero a ese documento.
3. **Dinero en enteros:** centavos (`number` entero), lempiras (`HNL`, símbolo `L`) por defecto, separador de miles `,` y decimal `.`. Formatear solo en la UI. Zona horaria `America/Tegucigalpa`.
4. **TypeScript estricto:** `strict: true`, sin `any`, sin `@ts-ignore`.
5. **Pruebas primero en el núcleo:** todo cambio en `src/core` empieza con una prueba que falla. `npm test`, `npm run lint` y `npm run typecheck` pasan antes de cada commit.
6. **El núcleo no conoce React:** `src/core/**` es TypeScript puro, sin React, React Native ni Expo (ESLint lo impide).
7. **Listo para sincronizar desde el día uno:** IDs ULID; toda tabla nueva lleva `business_id`, `created_by`, `created_at`, `updated_at` y `deleted_at` (borrado con rastro). La sincronización (Cloudflare Workers + D1, cola de cambios, gana la última edición con aviso) llega en su fase, pero el modelo ya la soporta.
8. **Solo Android, sin web.** Funciona sin internet; la red solo se usa para sincronizar.
9. **Escrituras que tocan varias tablas o cuentas** van en una transacción SQLite.
10. **Migraciones aditivas;** nunca borrar datos del usuario.
11. **Idioma:** código, nombres y commits en inglés (Conventional Commits). Textos de la interfaz en español de Honduras, centralizados en `src/i18n/es.ts`.
12. **Dependencias:** solo las de la sección 2. Para otra, preferir no agregarla; si hace falta, anotarla en la tabla con la razón.

## 2. Stack

Expo (SDK 58) con development build, `expo-router`, TypeScript, Jest (`jest-expo`), ESLint (`eslint-config-expo`) y Prettier, como MyMoney. Las demás dependencias de MyMoney (`op-sqlite` con SQLCipher, `drizzle-orm`, `expo-speech-recognition`, `expo-secure-store`, `expo-local-authentication`, `@gorhom/bottom-sheet`, `react-native-reanimated`, `react-native-gesture-handler`, `date-fns`, `fastest-levenshtein`, `@noble/*`…) se agregan cuando una tarea las necesite, en la versión que elija `npx expo install`. `ulid` (o generador propio con `expo-crypto`) para los IDs.

## 3. Estructura

```
app/                 ← rutas expo-router (pantallas)
src/core/            ← dominio puro, 100 % probado
  domain/            ← tipos (Business, Product, Event, Sale, Payment…) y dinero
  sales/             ← precios, totales y saldos de ventas (vouchers)
  events/            ← eventos activos y evento sugerido
  reports/           ← métricas de los tableros (negocio y evento)
  nlu/               ← parser de frases (a partir del de MyMoney)
src/features/        ← casos de uso + UI por función
src/infra/           ← SQLite, voz, sincronización
src/ui/              ← componentes y tema (claro/oscuro)
src/i18n/es.ts
tests/               ← corpus de frases y pruebas de integración
```

## 4. Diseño aprobado

Prototipo aprobado el 2026-12-20: https://claude.ai/artifact/At6U3mwYSPsrrnYXretHj2 (6 pantallas: captura con evento, pregunta del gasto, pedido y voucher, tablero del negocio, tablero del evento, comparar eventos). Las pantallas se construyen como ahí; un cambio de aspecto lo aprueba el product owner. Fuente Plus Jakarta Sans; fondo `#F6F4EF`, texto `#1D1B26`, acento `#4F3BD6`; cobrado `#0E7A52`, gastos `#C02A4E`, por cobrar `#1D4F94`, perdido `#4A4656`; cada evento con su color (Navidad `#E8930C`). Modo oscuro con los mismos tokens.

## 5. Forma de trabajo

- Una rama por cambio; PR con `gh api` (REST); se fusiona cuando pasan `npm test`, `npm run lint` y `npm run typecheck`.
- Al cerrar una tarea: actualizar `docs/handoff.md` (estado y siguiente paso) y marcar en `docs/requisitos.md` lo que cambió.

```bash
npm test
npm run lint
npm run typecheck
```
