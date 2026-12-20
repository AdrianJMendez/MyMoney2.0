# Handoff — dónde quedó el trabajo

Actualizado: 2026-12-20

## Estado

- Fase 0 (descubrimiento): requisitos borrador 1 con las preguntas 🔴 del cliente respondidas.
- Fase 1a (diseño): **cerrada.** El product owner aprobó el [prototipo](https://claude.ai/artifact/At6U3mwYSPsrrnYXretHj2) el 2026-12-20.
- Fase 1 (negocio en un teléfono): empieza ahora.

## Siguiente paso

1. ~~Proyecto Expo con TypeScript estricto, ESLint, Prettier y Jest.~~ Hecho el 2026-12-20, con CI en GitHub Actions (`npm test`, `lint`, `typecheck` en cada PR). Paquete Android `com.adrianjmendez.mymoney2`, para convivir con MyMoney en el mismo teléfono. Falta compilar el development build en la PC (receta de MyMoney, `docs/handoff.md` de ese repositorio).
2. ~~Núcleo de la fase 1 en `src/core`~~ Hecho el 2026-12-20 con pruebas primero (59 en verde):
   - `domain`: tipos (Product con variantes, SalesEvent, EventPrice, Sale, SaleLine, Payment, WriteOff, Expense), centavos y reparto proporcional; fechas, `Result` y ULID copiados de MyMoney.
   - `sales`: precio de cada renglón (dicho → del evento para la variante o el producto → de la variante → del catálogo); si el producto tiene variantes y no se dijo cuál, pide elegir, salvo que el precio dicho coincida con una sola. Saldo de cada venta (voucher): sin pagar, parcial, pagada, perdida.
   - `events`: eventos abiertos, evento sugerido para la tarjeta y opciones de la pregunta “¿Para qué fue este gasto?”.
   - `reports`: tablero del negocio y del evento, utilidad por producto, semana/quincena/mes hasta hoy contra el periodo anterior al mismo día, últimos 6 meses y comparar eventos al mismo día.
3. ~~Parser de frases en `src/core/nlu`~~ Hecho el 2026-12-20 (236 pruebas en total, 48 frases del corpus en `tests/corpus/phrases.json`: F-01, F-02, G-01 a G-28 y 18 de las historias A). Reutiliza de MyMoney la normalización, los números, los montos, las cuentas y las fechas; lo nuevo: ventas y pedidos (un borrador por producto), gastos con destino, pagos, pérdidas, entregas, abrir y cerrar eventos, precio por evento, producto nuevo, costo promedio, “esto no es del evento” y consultas. Tarda menos de 1 ms por frase en la PC de la nube.
4. **Siguiente:** datos (Drizzle + op-sqlite cifrada, con columnas de sincronización) y luego las pantallas del prototipo, empezando por captura y tarjeta de guardar.

## Decisiones técnicas (2026-12-20)

- **Precio dicho** (“un pastel de 350”): vale solo para esa venta; el catálogo no cambia. Si P-07 decide otra cosa, se agrega la actualización del catálogo encima.
- **Lo cobrado por periodo** cuenta los pagos por su fecha; **lo vendido**, las ventas por su fecha. **Por cobrar** es lo que deben, al final del periodo, las ventas de ese periodo.
- **Utilidad por producto:** un pago se reparte entre los renglones de su venta según su monto (resto mayor, sin perder centavos). En un evento, el producto carga sus gastos asignados; si no tiene, se usa costo promedio × unidades (marcado como estimado). Por eso la suma de utilidades menos los generales puede no ser igual a la ganancia del evento cuando hay costos promedio: la ganancia usa solo gastos reales.
- **Evento sugerido:** el abierto que vende todos los productos de la frase; si hay varios, el último usado; si ninguno, el último usado o el más nuevo.
- **Comparar eventos** se hace al mismo día de avance (Navidad 2026 al día 20 contra Navidad 2025 al día 20), tope en el fin del evento anterior.

### Parser (2026-12-20)

- **Nunca autoguarda:** cada borrador lleva `questions` (solo códigos e ids; el texto vive en la UI) y `confidence` = 1 − 0.25 por pregunta − 0.1 si la cuenta fue difusa − 0.1 si el monto es dudoso (“1.500”).
- **Orden de lectura:** fecha futura (“para el sábado” = entrega, “nos paga el viernes” = vence) → fecha pasada → nombres (clientes, proveedores, lugares, eventos; “doña” opcional) → “fuera del evento” → productos (plural, cantidad y variante) → cuentas → montos.
- **Precio en una venta:** después de “de”, “a” o “en” es por unidad; después de “por” es el total. Sin palabra, por unidad si es una sola pieza y total si son varias.
- **Pagos, pérdidas y entregas** se enlazan a la venta pendiente que nombran el cliente y los productos (con cantidad, si se dijo); si quedan varias, se pregunta cuál. “Todo” = lo que se debe; “la mitad” = la mitad del total.
- **Dictado pegado:** “Cuentavac” se separa en “cuenta vac”, y para las cuentas b = v y s = z.
- **Gasto sin evento abierto** es del negocio, sin pregunta.

## Pendiente de decidir

- D-02, orden de fases (recomendación: sincronizar después de clientes y pagos).
- P-13, método de inicio de sesión (antes de la fase 3).
- Preguntas 🟡 del cliente en `docs/preguntas.md`; ninguna bloquea.
