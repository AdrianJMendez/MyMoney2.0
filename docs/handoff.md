# Handoff — dónde quedó el trabajo

Actualizado: 2026-12-20

## Estado

- Fase 0 (descubrimiento): requisitos borrador 1 con las preguntas 🔴 del cliente respondidas.
- Fase 1a (diseño): **cerrada.** El product owner aprobó el [prototipo](https://claude.ai/artifact/At6U3mwYSPsrrnYXretHj2) el 2026-12-20.
- Fase 1 (negocio en un teléfono): empieza ahora.

## Siguiente paso

1. ~~Proyecto Expo con TypeScript estricto, ESLint, Prettier y Jest.~~ Hecho el 2026-12-20, con CI en GitHub Actions (`npm test`, `lint`, `typecheck` en cada PR). Paquete Android `com.adrianjmendez.mymoney2`, para convivir con MyMoney en el mismo teléfono. Falta compilar el development build en la PC (receta de MyMoney, `docs/handoff.md` de ese repositorio).
2. Núcleo de la fase 1 en `src/core`, con pruebas primero: tipos de dominio, precios (catálogo, variante, precio del evento), totales de venta, saldo de cada venta (voucher), métricas de los tableros.

## Pendiente de decidir

- D-02, orden de fases (recomendación: sincronizar después de clientes y pagos).
- P-13, método de inicio de sesión (antes de la fase 3).
- Preguntas 🟡 del cliente en `docs/preguntas.md`; ninguna bloquea.
