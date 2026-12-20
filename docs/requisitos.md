# App para pymes (a partir de MyMoney) — Análisis de requisitos

Borrador 1 · 2026-12-20 · Analista: Claude (desarrollador senior) · Product owner: Adrián

> **Proyecto aparte (decidido 2026-12-20):** no se mezcla con MyMoney personal ni con Atomic: repositorio, sesiones y app propios. Puede copiar código de MyMoney como punto de partida (como se hizo con Atomic), pero nunca cambiar MyMoney.
>
> **Estado: borrador 1 con las preguntas del cliente que bloqueaban ya respondidas (2026-12-20).** Antes de programar falta que el product owner apruebe el alcance (sección 11) y decida D-02; P-13 (inicio de sesión) puede esperar a la fase 3. Este documento es la referencia de desarrollo: cada decisión que cambie se anota aquí, no en el chat.

## 0. Cómo leer este documento

Cada requisito dice de dónde salió, porque el error más caro en un proyecto es construir algo que nadie pidió o entender mal lo que sí se pidió:

| Marca | Origen | Confianza |
| --- | --- | --- |
| **[M]** | Minuta de la reunión con el cliente (2026-12-20) | Alta: lo dijo el cliente, pero en pocas palabras |
| **[L]** | Llamada con el product owner después de la reunión (2026-12-20) | Alta |
| **[A]** | Aclaración escrita del product owner (2026-12-20, después de la llamada) | Alta |
| **[S]** | Supuesto del analista | **Baja: hay que confirmarlo** |
| **[MM]** | Ya existe en MyMoney 0.2.2 | Comprobado en el código |

Prioridad (MoSCoW): **Debe** (sin esto no sirve), **Debería** (importante, puede esperar una fase), **Podría** (si sobra tiempo), **No por ahora** (fuera de esta versión, pero el diseño no lo impide).

## 1. Contexto y visión

**Qué dijo el product owner [L]:** “Quiero modificar MyMoney. Que ya no sea solo para mí: que también la pueda usar una pyme, como un CRM propio. Cada pyme tiene sus ventas, sus gastos operativos, sus gastos por productos, sus gastos recurrentes. Pero quiero hacerla fácil: el sentido de MyMoney es que solo tengamos que decir *gasté esto, se ingresó esto, falta que ingrese esto*, y la aplicación hace los cálculos, muestra los dashboards, mira los presupuestos, todo.”

**Visión (una frase):** que el dueño de una pyme lleve ventas, gastos, cobros pendientes y eventos de temporada **hablándole al teléfono**, y que él y su socio vean los mismos números al instante, sin contador ni hoja de cálculo.

**El principio que no se negocia:** registrar cuesta una frase o un toque. Toda función nueva se mide contra eso: si obliga a llenar un formulario para registrar, está mal diseñada. Las preguntas de la app son de un toque y solo cuando falta algo.

**Es otra app [A]:** se construye a partir de MyMoney, pero aparte; MyMoney sigue siendo solo de finanzas personales.

**Primer cliente:** una pyme pequeña [L] (probablemente de comida o repostería por los ejemplos: pasteles, platos de arroz [M][L] — **[S]**, confirmar el giro). Vende mucho en temporadas como Navidad [L].

## 2. Glosario (para que todos digamos lo mismo)

Definir los términos es la mitad del análisis. Los marcados ⚠️ todavía no están claros.

| Término | Significado propuesto | Origen |
| --- | --- | --- |
| **Negocio** (empresa, pyme) | El dueño de los datos: sus cuentas, productos, eventos, clientes y movimientos. Varias personas pueden pertenecer a un negocio. | [L] [S nombre] |
| **Miembro** | Una persona con acceso a un negocio. Hoy todos con los mismos permisos. | [L] |
| **Movimiento** | Lo que ya existe en MyMoney: gasto, ingreso, transferencia o ajuste. | [MM] |
| **Venta** | Lo que se le vende a un cliente: uno o varios renglones (producto × cantidad × precio). Puede estar pagada, a medias o sin pagar, y entregada o por entregar. | [M] [L] [A] |
| **Pedido** | Una venta para entregar en otra fecha (“para el domingo”), todavía sin entregar y normalmente sin pagar. Cuando se entrega o se paga, la app debe reconocer que es la misma venta. | [A] |
| **Producto** | Algo que el negocio vende, con precio de venta y, opcional, costo promedio por unidad. | [M] [L] [A] |
| **Evento** | Un periodo de ventas con nombre (“Navidad 2026”), con sus productos y precios, y sus propios tableros. | [L] [M] |
| **Activo / interno al evento** | Un movimiento que pertenece al evento. Lo contrario: **externo** (del negocio, pero fuera del evento). | [L] |
| **Gasto operativo** | Gasto para que el negocio funcione (luz, renta, gas). | [L] [S definición] |
| **Gasto por producto** | Gasto en insumos de lo que se vende (harina, arroz). Si la frase no dice el producto, la app lo pregunta (RF-25b). | [L] [A] |
| **Gasto recurrente** | Lo que ya existe en MyMoney: se repite cada semana, quincena o mes. | [L] [MM] |
| **Cuenta por cobrar** (CxC) | Dinero que un cliente le debe al negocio (“falta que ingrese esto”). | [M] [L] |
| **Pago** | Dinero que entra por una venta: total, parcial (“Isaac solo pagó la mitad”) o el resto. Cada pago queda ligado a su venta y su cliente. | [A] |
| **Pérdida** (incobrable) | Lo que se decide no cobrar (“no le voy a cobrar a Isaac”): cierra la deuda y cuenta como pérdida, no como venta cobrada. | [A] |
| **Cliente** | A quien el negocio le vende. **No** usa la app. | [M] |
| **Proveedor** | A quien el negocio le compra. ¿Es lo mismo que el “comercio” de MyMoney? | [M] [S] |
| **Voucher** | **Definido [A]:** el registro del pago de cada cliente por cada venta: cuánto pagó, cuánto falta, o si se dio por perdido. “Llevar conteo de vouchers” = ver, por cliente y por venta, lo cobrado y lo pendiente. | [M] [A] |
| **Cuenta predeterminada de ingresos / de gastos** | Adónde va una venta o de dónde sale un gasto si la frase no lo dice. Pueden ser la misma. | [L] |
| **Ganancia** | **Definida [A]: con lo cobrado.** Pagos recibidos − gastos. Lo pendiente no cuenta hasta que se cobra; lo dado por perdido nunca entra (se muestra aparte). | [M] [A] |
| **Costo de un producto** | **Definido [A]:** en un evento, un producto carga **solo los gastos asignados a él** (“harina para los pasteles”). Fuera de eventos, cada producto tiene un **costo promedio por unidad** que se pone al configurarlo. | [A] |
| **Gasto general del evento** | Gasto del evento que no es de ningún producto (transporte, gas): es un **gasto operativo del evento**. **No se reparte** entre productos; solo se resta en la ganancia total del evento. | [A] |
| **Utilidad por producto** | Ventas del producto − sus gastos asignados (en evento) o − costo promedio × unidades (fuera de evento). | [M] [A] |

## 3. Actores

| Actor | Qué hace | Usa la app | Origen |
| --- | --- | --- | --- |
| Dueño de la pyme | Registra ventas y gastos, configura productos y eventos, ve tableros | Sí | [L] |
| Socio o familiar | Lo mismo que el dueño; lo que uno registra lo ve el otro | Sí | [L] |
| Cajero o empleado | Solo registrar ventas, sin ver utilidad | **No por ahora** (dejar la puerta abierta) | [L] |
| Cliente de la pyme | Compra; puede deber (CxC) | No | [M] |
| Adrián | Dueño del producto (desarrolla y da soporte) | Solo para soporte | [L] [A] |

## 4. Requisitos funcionales

### 4.1 Negocio, personas y acceso

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-01 | Un negocio con sus datos separados de los de cualquier otro negocio | Debe | [L] | Un miembro de A nunca ve datos de B, ni por la API |
| RF-02 | Varias personas en un negocio; lo que una registra le aparece a la otra | Debe | [L] | Con conexión, un movimiento de A aparece en el teléfono de B en ≤ 30 s **[S cifra]**; sin conexión, en cuanto vuelve |
| RF-03 | Todos los miembros con los mismos permisos | Debe | [L] | — |
| RF-04 | Cada registro guarda quién lo hizo y cuándo | Debe | [S] | En el detalle de un movimiento se ve “Registrado por María, 3:10 p. m.” |
| RF-05 | Roles (cajero sin ver utilidad, etc.) | No por ahora | [L] | El modelo de datos guarda el rol del miembro desde el inicio, aunque solo exista “dueño” |
| RF-06 | Iniciar sesión y unirse a un negocio por invitación | Debe | [S] | El dueño invita (enlace o código) y el otro entra sin que Adrián intervenga |
| RF-07 | Finanzas personales fuera de esta app | Decidido | [A] | Esta app es solo para negocios; MyMoney sigue aparte |

### 4.2 Cuentas

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-10 | Cuentas del negocio (efectivo, banco, tarjeta) como en MyMoney | Debe | [MM] | — |
| RF-11 | Cuenta predeterminada de ingresos y cuenta predeterminada de gastos, configurables; pueden ser la misma | Debe | [L] | “Vendí un pastel de 350” cae en la de ingresos; “compré harina 450” sale de la de gastos |
| RF-12 | Si la frase nombra la cuenta, gana la frase | Debe | [MM] | Igual que hoy en MyMoney |

### 4.3 Productos y ventas

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-20 | Catálogo de productos con nombre, precio y apodos (“plato de arroz”, “arroz”) | Debe | [M] [L] | Crear un producto toma nombre y precio; lo demás opcional |
| RF-21 | Vender diciendo producto y cantidad; la app calcula el total con el precio del catálogo | Debe | [M] | “Vendí 5 platos de arroz” con precio L 80 → venta de L 400, 5 unidades |
| RF-22 | Vender diciendo el precio | Debe | [L] | “Vendí un pastel de 350” → venta de L 350, 1 pastel. Si el catálogo dice otro precio: ver P-07 |
| RF-23 | Varias líneas en una frase | No por ahora | [S] [MM: ya hay frases múltiples] | “Vendí 2 pasteles y 3 platos de arroz” → una venta, dos renglones |
| RF-20a | **Variantes opcionales:** cada dueño decide al configurar si un producto tiene variantes (sabores, tamaños) con su propio precio y costo, o si cada una es un producto aparte | Debe | [A] | “Pastel” con variantes Chocolate L 380 y Vainilla L 350: “vendí un pastel de chocolate” usa L 380; “vendí un pastel” muestra las variantes en la tarjeta para elegir con un toque. Sin variantes, funciona como hoy |
| RF-24 | Producto que no existe | Debe | [S] | Pregunta con un toque: “¿Agrego *quesadilla* a tus productos a L 60?” / “Solo esta vez” |
| RF-25 | Costo promedio por unidad al configurar un producto (opcional), para la utilidad fuera de eventos | Debe | [A] | Pastel: precio L 350, costo promedio L 180 → utilidad L 170 por pastel |
| RF-25a | En un evento, cada producto carga solo los gastos asignados a él; los generales no se reparten | Debe | [A] | “Harina para los pasteles 450” → costo de Pastel; “transporte 600” → gasto operativo del evento, solo en la ganancia total. Si un producto no tiene gastos asignados y tiene costo promedio, se usa ese **[S]** |
| RF-26 | Inventario o existencias | No por ahora | [S] | Nadie lo pidió; confirmar que no se necesita |

### 4.4 Eventos

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-30 | Crear un evento con nombre y fechas | Debe | [L] | “Navidad 2026, del 1 al 31 de diciembre” |
| RF-31 | Productos del evento: nuevos, o tomados del catálogo con otro precio | Debe | [L] [M] | Cambiar el precio en el evento no cambia el catálogo |
| RF-32 | Mientras hay un evento activo, la app **asume “del evento”** y **siempre muestra la tarjeta para guardar** (nunca autoguarda), con el evento ya elegido, para decir que no desde el principio | Debe | [M] [L] [A] | “Vendimos 3 pasteles” con Navidad activa → tarjeta con “Evento: Navidad” marcado; un toque lo cambia a “Fuera del evento” antes de guardar. Si la frase dice que no es del evento, ya viene marcado así. Fuera de eventos, se guarda como en MyMoney (autoguardado con Deshacer si está segura) **[S]** |
| RF-33 | Vista del evento con sus tableros (sección 6) | Debe | [M] [L] | En Android (sin web, decidido [A]) |
| RF-34 | Gastos del evento divididos y filtrables por lugar de compra, proveedor y categoría | Debe | [M] | MyMoney ya filtra por comercio y categoría; falta proveedor |
| RF-35 | Cerrar un evento: deja de preguntar y queda su resumen | Debe | [S] | — |
| RF-36 | **Varios eventos activos a la vez** | Debe | [A] | Con Navidad y Boda Pérez abiertos, la tarjeta muestra los dos y “Fuera del evento” para elegir con un toque; viene marcado el que tiene ese producto, o el último usado |

### 4.5 Clientes, pedidos y pagos (vouchers)

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-40 | Clientes con nombre y datos de contacto opcionales | Debe | [M] | Se crean al vuelo desde una frase |
| RF-41 | Registrar una venta fiada o un “falta que ingrese” como cuenta por cobrar del cliente | Debe | [M] [L] | “Le vendí 3 pasteles a doña Marta, me paga el viernes” → CxC de L 1,050, vence el viernes |
| RF-41a | **Pedidos:** vender un producto del catálogo para una fecha futura, sin entregar y sin pagar | Debe | [A] | “Le vendí un pastel a Isaac para el domingo” → pedido de Isaac, entrega el domingo, precio del catálogo, pendiente de pago |
| RF-41b | **Reconocer el pedido después:** al entregar o al recibir el pago, la frase se liga al mismo pedido, no crea una venta nueva | Debe | [A] | “Ya entregué el pastel de Isaac” y “Isaac pagó el pastel” cierran ese pedido. Si Isaac tiene varios pendientes, pregunta cuál con un toque |
| RF-41c | Pedidos por entregar a la vista (hoy, mañana, esta semana) | No por ahora | [S] | Lista de pedidos del día y aviso local la mañana de la entrega |
| RF-42 | El cliente es **opcional**; la app lo pide solo cuando la venta queda pendiente de pago (pedido o fiado) | Debe | [M] [A] | “Vendí 5 platos de arroz” se guarda sin preguntar (venta de mostrador); “vendí un pastel para el domingo” sin nombre pregunta “¿a quién?” con los clientes recientes como opciones |
| RF-43 | Registrar pagos parciales y ver el saldo de cada cliente y de cada venta | Debe | [A] | “Isaac solo pagó la mitad” → pago de L 175 de L 350, quedan L 175 |
| RF-43a | Pago total | Debe | [A] | “Isaac ya pagó todo” → la venta queda pagada |
| RF-43b | Dar por perdido lo que falta | Debe | [A] | “No le voy a cobrar a Isaac” → cierra el saldo como pérdida, con el motivo si lo dice; cuenta en los tableros como pérdida |
| RF-44 | Aviso de cobros vencidos | No por ahora | [S] | Notificación local como los recurrentes de MyMoney |
| RF-45 | Facturación por cliente (cuánto le vendimos a cada uno) | Debe | [M] [A] | Clientes con nombre y aparte un total “de mostrador” |
| RF-46 | Vouchers: por cliente y por venta, lo cobrado, lo pendiente y lo perdido | Debe | [M] [A] | Vista de cliente: sus ventas, pagos y saldo; vista de evento: total cobrado, por cobrar y perdido |
| RF-47 | Facturas fiscales (SAR, CAI) | Fuera | [A] | **Resuelto:** es para control interno, no facturación legal (P-09) |

### 4.6 Gastos

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-50 | Gastos operativos, por producto y recurrentes | Debe | [L] [MM recurrentes] | “Pagué la luz del local 1,200” → operativo |
| RF-51 | Proveedores | Debe | [M] | ¿Proveedor = comercio de MyMoney? (P-10) |
| RF-25b | **Si el gasto no dice para qué producto, la app pregunta**, en una sola pregunta de un toque que también resuelve “¿del evento o fuera?” | Debe | [A] | Con Navidad activa, “compré 450 en La Colonia” pregunta: **Pastel · Plato de arroz · General del evento · Fuera del evento**. “General del evento” es gasto operativo del evento: no se reparte. Si la frase ya lo dice (“harina para los pasteles”), no pregunta |
| RF-52 | ~~Ligar un gasto a un producto concreto~~ | — | — | Ya lo cubre RF-25b: si la frase o el toque dicen el producto, el gasto va solo a ese producto |

### 4.7 Lo que se queda de MyMoney

Captura por voz y texto, tarjeta de confirmación, preguntas de un toque, aprendizaje de correcciones, categorías con palabras clave, recurrentes, presupuestos con avisos, reportes con filtros y vistas guardadas, respaldo cifrado y CSV, bloqueo con huella [MM]. Todo sigue funcionando sin conexión en el teléfono.

## 5. Requisitos no funcionales

| ID | Atributo | Criterio | Origen |
| --- | --- | --- | --- |
| RNF-01 | **Facilidad** | Registrar una venta o un gasto en < 5 s con una frase; nunca más de 2 preguntas por registro | [L] |
| RNF-02 | **Funciona sin internet** en Android | Registrar, ver y editar sin conexión; sincroniza al volver | [L] [MM] |
| RNF-03 | **Sincronización** | Ver RF-02; nunca se pierde ni se duplica un registro aunque dos personas registren sin conexión | [S] |
| RNF-04 | **Aislamiento entre negocios** | Toda consulta del servidor filtra por negocio; pruebas automáticas que lo comprueban | [S] |
| RNF-05 | **Seguridad** | Base cifrada en el teléfono (como hoy), HTTPS, sesiones que expiran, nada de contraseñas guardadas en texto | [MM] [S] |
| RNF-06 | **Costo** | Arrancar en $0 al mes (Cloudflare gratis) | [L] |
| RNF-07 | **Dinero exacto** | Centavos enteros, lempiras por defecto, como en MyMoney | [MM] |
| RNF-08 | **Auditoría** | Quién y cuándo en cada registro; nada se borra del servidor sin rastro | [S] |
| RNF-09 | **Escalable** | Agregar roles, más negocios y más usuarios sin rehacer el modelo | [L] |
| RNF-10 | **Idioma** | Español de Honduras en todo, como MyMoney | [MM] |
| RNF-12 | **Diseño bonito y claro** | Antes de construir las pantallas, el product owner aprueba un prototipo visual navegable (lo que funcionó en Atomic 1.1.0: aprobó el prototipo y luego la construcción). Modo claro y oscuro; pocos pasos; se entiende sin leer | [A] |
| RNF-11 | **Respaldo** | El servidor es copia, pero el negocio puede exportar todo (CSV y respaldo) | [S] |

## 6. Tableros con filtros (definiciones a validar)

**Dos tableros [A]:** uno del **negocio** (lo de siempre, fuera de eventos) y uno por **evento**. Los dos con filtros como los de MyMoney [MM]: **periodo** (semana, quincena, mes, personalizado, y comparar con el periodo anterior), cuenta, categoría, producto, cliente, proveedor y lugar de compra, más vistas guardadas. El del negocio puede incluir o excluir lo de los eventos.

| ID | Requisito | Prioridad | Origen | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| RF-60 | Tablero del negocio con filtros de periodo y los demás filtros | Debe | [A] [MM] | “Esta quincena”: ventas, gastos, ganancia, cobrado, por cobrar, por cliente y por producto |
| RF-61 | Tablero de cada evento con los mismos filtros | Debe | [M] [A] | Las métricas de la tabla de abajo |
| RF-62 | En el tablero del negocio, incluir o excluir lo de los eventos | Debe | [A] | Interruptor “con eventos / sin eventos” |
| RF-63 | **Comparar eventos:** elegir un evento pasado y el actual (o dos cualesquiera) y verlos lado a lado | Debe | [A] | “Navidad 2025 vs. Navidad 2026”: ventas, gastos, ganancia, pérdidas, cobrado, unidades y utilidad por producto, con la diferencia en lempiras y en % |
| RF-64 | **Periodos largos:** además de semana, quincena y mes, “últimos 6 meses” con la tendencia mes a mes | Debe | [A] [MM] | Gráfica de ventas, gastos y ganancia por mes de los últimos 6 meses, como la “Tendencia (6 meses)” de MyMoney |

Cada métrica debe tener una fórmula; si no, cada persona entiende un número distinto.

| Tablero | Fórmula propuesta | Datos que necesita | Estado |
| --- | --- | --- | --- |
| Gastos totales | Σ gastos marcados “del evento” | Marca de evento | Listo para diseñar |
| Ganancia | Σ pagos recibidos − Σ gastos (asignados + generales) | Pagos y gastos | Listo para diseñar. En un evento cuentan los pagos de sus ventas, se cobren cuando se cobren; en los tableros por periodo, los pagos recibidos en ese periodo **[S]** |
| Detalle de venta | Lista de ventas: fecha, productos, cantidades, total, cliente, cuenta | Renglones de venta | Listo |
| Facturación por cliente | Σ ventas por cliente, más “de mostrador” | Cliente cuando lo hay | Listo para diseñar |
| Utilidad por producto | Lo cobrado del producto − sus gastos asignados (en evento) o − costo promedio × unidades (fuera de evento) | Gastos asignados o costo promedio | Listo para diseñar. Un pago parcial se reparte entre los renglones de su venta según su monto (decisión técnica, coherente con P-11) |
| Pagos (vouchers) | Cobrado, por cobrar y perdido; por cliente | Pagos y pérdidas ligados a ventas | Listo para diseñar |
| Pedidos | Por entregar, entregados; por fecha | Fecha de entrega | Listo para diseñar |

Solo estos tableros en esta versión (alcance congelado, sección 11.1).

## 7. Cómo se habla con la app (borrador de corpus)

Como en MyMoney, el corpus es la definición de “funciona”. **Todas son supuestos hasta tener frases reales del cliente** (P-12).

| Frase | Lo que debería entender |
| --- | --- |
| “Vendí un pastel de 350” | Venta · Pastel × 1 · L 350 · cuenta de ingresos predeterminada |
| “Vendí 5 platos de arroz” | Venta · Plato de arroz × 5 · precio de catálogo |
| “Vendí 2 pasteles y 3 platos de arroz, en efectivo” | Una venta, dos renglones, cuenta Efectivo |
| “Le vendí 3 pasteles a doña Marta, me paga el viernes” | Venta fiada · CxC de doña Marta · vence el viernes |
| “Doña Marta pagó 500” | Pago parcial a la venta pendiente de doña Marta |
| “Le vendí un pastel a Isaac para el domingo” | Pedido · Isaac · Pastel × 1 · precio de catálogo · entrega el domingo · sin pagar [A] |
| “Ya entregué el pastel de Isaac” | Marca entregado ese pedido |
| “Isaac solo pagó la mitad” | Pago de la mitad del pedido; queda la otra mitad [A] |
| “Isaac ya pagó todo” | Pago del saldo; venta pagada [A] |
| “No le voy a cobrar a Isaac” | El saldo pendiente pasa a pérdida [A] |
| “Compré harina 450 en La Colonia” | Gasto por producto (insumo) · comercio La Colonia · cuenta de gastos |
| “Pagué la luz del local 1,200” | Gasto operativo · Servicios |
| “Empezó Navidad” / “Terminó el evento” | Activa / cierra el evento |
| “¿Cuánto llevamos vendido en Navidad?” | Pregunta: total de ventas del evento |

### 7.1 Frases reales (P-12, dictadas por el product owner como las diría la pyme, 2026-12-20)

Se guardan **tal como llegaron del reconocimiento de voz** (con sus errores), porque eso es lo que el parser recibirá.

| # | Frase tal como se dijo | Lo que debe entender | Notas para el parser |
| --- | --- | --- | --- |
| F-01 | “Gastamos 1.500 lempiras en verduras en la Colonia con Cuentavac” | Gasto · L 1,500 · Insumos (verduras) · lugar La Colonia · cuenta BAC. Con un evento activo: pregunta producto o “general del evento” (RF-25b) | “1.500” con punto = mil quinientos; “Cuentavac” es “cuenta BAC” mal oído (pegado y con V): el alias debe tolerarlo; “gastamos” en plural |
| F-02 | “El cliente nos pagó 1.500 que nos debía, de dos pasteles tales que ya estaban como objeto” | Pago de L 1,500 a la venta pendiente de 2 pasteles (producto del catálogo). Si solo hay una venta pendiente con pasteles, se liga sola; si hay varias o no hay nombre, pregunta cuál con un toque (mostrando cliente, fecha y saldo) | “El cliente” sin nombre: buscar por producto y cantidad entre lo pendiente; “tales” = el tipo de pastel (¿hay variantes de un producto? ver P-21) |

### 7.2 Frases generadas en el mismo estilo [S] (2026-12-20)

El product owner dio dos frases de ejemplo y pidió completar el resto en ese estilo. **Son supuestos:** las reales del cliente las reemplazan o se agregan cuando lleguen; toda frase real que falle se agrega aquí antes de arreglarla.

| # | Frase | Lo que debe entender |
| --- | --- | --- |
| G-01 | “Vendimos 3 pasteles de 350” | Venta · Pastel × 3 · L 1,050 · cuenta de ingresos · de mostrador |
| G-02 | “Se vendieron 10 platos de arroz en efectivo” | Venta · Plato de arroz × 10 · precio de catálogo · Efectivo |
| G-03 | “Doña Marta pidió 2 pasteles para el sábado” | Pedido · doña Marta · Pastel × 2 · entrega el sábado · sin pagar |
| G-04 | “Le vendimos un pastel a Isaac, nos paga el viernes” | Venta fiada · Isaac · Pastel × 1 · pendiente; el viernes es fecha de cobro, no de entrega |
| G-05 | “Isaac nos dio 200 de adelanto” | Pago parcial de L 200 a la venta pendiente de Isaac |
| G-06 | “Doña Marta ya pagó todo” | Pago del saldo de doña Marta; venta pagada |
| G-07 | “Ya entregamos los pasteles de doña Marta” | Pedido entregado (el pago sigue como esté) |
| G-08 | “Lo de Isaac ya no lo vamos a cobrar” | El saldo pendiente de Isaac pasa a pérdida |
| G-09 | “Nos transfirieron 700 a la BAC por el pedido de Karla” | Pago de L 700 al pedido de Karla, a la cuenta BAC |
| G-10 | “Vendimos 2 pasteles y 5 platos de arroz” | Venta de dos renglones (si RF-23 sigue fuera: pregunta o guarda dos ventas — decisión técnica en la fase 1) |
| G-11 | “Compramos harina y azúcar para los pasteles, 850 en Pricesmart” | Gasto · L 850 · insumos asignados a Pastel · lugar Pricesmart |
| G-12 | “Pagamos 600 de transporte” | Gasto · L 600 · con evento activo: general del evento (operativo) |
| G-13 | “Gastamos 300 en gas” | Gasto · L 300 · con evento activo pregunta: producto, general o fuera |
| G-14 | “Pagamos la luz del local, 1.200 con la BAC” | Gasto operativo · Servicios · L 1,200 · BAC; con evento activo pregunta (RF-25b), porque “local” no dice si es del evento |
| G-15 | “Le compramos 40 libras de arroz a Don Chepe, 900” | Gasto · L 900 · proveedor Don Chepe · insumos de Plato de arroz |
| G-16 | “Pagamos 2,500 de la renta” | Gasto operativo · Renta · fuera del evento (recurrente si existe la regla) |
| G-17 | “Empezamos el evento de Navidad” | Activa el evento Navidad (lo crea si no existe, con fecha de hoy) |
| G-18 | “Cerramos Navidad” | Cierra el evento |
| G-19 | “Para Navidad el pastel va a 400” | Precio del Pastel en el evento Navidad = L 400 (catálogo intacto) |
| G-20 | “Agrega el pastel de chocolate a 380” | Producto nuevo Pastel de chocolate · L 380 |
| G-21 | “El plato de arroz nos sale como en 45” | Costo promedio del Plato de arroz = L 45 |
| G-22 | “Esto no es del evento” (justo después de un registro) | Cambia el último registro a fuera del evento, con Deshacer |
| G-23 | “¿Cuánto hemos vendido en Navidad?” | Responde: vendido y cobrado del evento |
| G-24 | “¿Quién nos debe?” | Lista de clientes con saldo pendiente |
| G-25 | “¿Cuánto nos debe Isaac?” | Saldo de Isaac, por venta |
| G-26 | “¿Qué pedidos hay para el domingo?” | Pedidos con entrega el domingo |
| G-27 | “¿Cuánto ganamos esta quincena?” | Ganancia (con lo cobrado) de la quincena |
| G-28 | “Vendimos 4 pasteles, 2 nos los pagaron y 2 quedaron pendientes con Karla” | Una venta de 4 pasteles con pago de 2, o dos ventas: **caso difícil**, preguntar con un toque |

## 8. Modelo de datos (propuesta)

Se construye sobre el de MyMoney (`docs/spec.md`, sección 5.3, del repositorio `AdrianJMendez/mymoney`). Todo lo nuevo lleva `business_id`, `created_by`, `created_at`, `updated_at` y `deleted_at` (borrado con rastro) para poder sincronizar y auditar desde el día uno. Los ids ya son ULID en MyMoney, lo que permite crear registros sin conexión en dos teléfonos sin choques.

| Tabla | Campos principales | Nota |
| --- | --- | --- |
| `businesses` | id, name, default_income_account_id, default_expense_account_id | Nueva |
| `members` | id, business_id, user_id, role (`owner` por ahora), joined_at | Nueva; deja abiertos los roles |
| `users` | id, email, name | Solo en el servidor |
| `products` | id, business_id, name, price, avg_unit_cost?, active | Nueva; costo promedio opcional [A] |
| `product_aliases` | id, product_id, alias, source | Como `account_aliases` |
| `product_variants` | id, product_id, name, price?, avg_unit_cost? | Opcional (RF-20a); si no tiene precio propio usa el del producto |
| `events` | id, business_id, name, starts_on, ends_on, status (planned/active/closed) | Nueva |
| `event_products` | event_id, product_id, price | Precio del evento sin tocar el catálogo |
| `customers` | id, business_id, name, phone?, note? | Nueva |
| `suppliers` | id, business_id, name | ¿O se usa `merchants`? (P-10) |
| `transactions` | + event_id?, customer_id?, supplier_id?, expense_kind (operating/product/recurring)?, created_by | Se extiende la tabla actual |
| `sale_lines` | id, sale_id, product_id, variant_id?, quantity, unit_price | Renglones de una venta |
| `sales` | id, business_id, customer_id?, event_id?, sold_on, deliver_on?, delivered_at?, total, status | Venta o pedido; el saldo sale de los pagos |
| `payments` | id, sale_id, account_id, amount, paid_on, transaction_id | Cada pago (el “voucher”); crea el ingreso en la cuenta |
| `write_offs` | id, sale_id, amount, reason?, on | Pérdida: lo que se decidió no cobrar |
| `changes` (servidor) | id, business_id, table, row_id, op, payload, author, at | Bitácora para sincronizar y auditar |

## 9. Arquitectura propuesta

Acordado [L] [A]: **Cloudflare en el plan gratis** y **solo Android** (la web se quitó). Lo demás es propuesta.

```
Android (Expo, a partir de MyMoney)
  SQLite cifrada local  ── cola de cambios ──►  Cloudflare Worker (API)
  funciona sin conexión ◄── cambios nuevos ──   D1 (SQLite) · un solo
                                                 esquema con business_id
```

- **Teléfono primero:** el teléfono sigue guardando todo local (como hoy) y manda sus cambios cuando hay conexión; recibe los de los demás. Así no se pierde la velocidad de MyMoney.
- **Conflictos:** casi todo se agrega y rara vez se edita. Regla propuesta: los registros nuevos nunca chocan (ULID); en una edición, gana la última con aviso; un borrado deja rastro.
- **Un solo esquema con `business_id`** en vez de una base por negocio: el plan gratis permite 10 bases por cuenta.
- **Inicio de sesión:** por decidir (P-13): con Google o con un código al correo. Hay librerías para Workers (por ejemplo Better Auth, por evaluar).

### 9.1 Límites del plan gratis de Cloudflare D1 (verificado el 2026-12-20)

| Límite | Plan gratis |
| --- | --- |
| Filas leídas | 5 millones por día |
| Filas escritas | 100,000 por día (cada índice tocado suma una) |
| Almacenamiento | 5 GB por cuenta; 500 MB por base |
| Bases de datos | 10 |
| Reinicio | Diario, 00:00 UTC (6:00 p. m. en Honduras) |
| Al pasarse | Las consultas fallan hasta el reinicio (Cloudflare anunció que hace cumplir el límite; la fecha exacta difiere entre sus páginas) |

Fuentes: [precios de D1](https://developers.cloudflare.com/d1/platform/pricing/), [límites de D1](https://developers.cloudflare.com/d1/platform/limits), [aviso de cumplimiento](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/). **Sin verificar todavía:** el límite diario de peticiones de Workers en el plan gratis.

**Cálculo de holgura [S]:** una pyme con 300 registros al día escribe unas 300 × 4 ≈ 1,200 filas (con índices y bitácora): ~1 % del límite. El riesgo no es el volumen, es que una consulta mal hecha lea tablas enteras: los tableros deben usar índices por `business_id` y fecha.

### 9.2 Lo que cambia de las reglas de MyMoney

**Resuelto (D-01, 2026-12-20) [A]:** al ser una app aparte, MyMoney conserva su regla “todo local, sin permiso `INTERNET`” sin cambios. Esta app nueva sí usa red, solo para sincronizar con Cloudflare, y sigue funcionando sin conexión en el teléfono.

## 10. Riesgos

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| Alcance que crece sin control (es “una plataforma”) | Alto | MVP con fases (sección 11); todo lo nuevo pasa por este documento |
| Sincronización con errores (perder o duplicar ventas) | Alto | Modelo de cambios con ULID, pruebas de dos teléfonos sin conexión, bitácora en el servidor |
| Un negocio ve datos de otro | Muy alto | `business_id` obligatorio, pruebas automáticas de aislamiento en la API |
| Términos mal entendidos (voucher, ganancia, utilidad) | Alto | Glosario aprobado por el cliente antes de diseñar |
| Que los proyectos se mezclen (MyMoney, Atomic y este) | Medio | Repositorio y sesiones aparte; se copia código, nunca se cambia MyMoney desde aquí |
| Límites del plan gratis o cambio de condiciones | Bajo | Monitorear; el plan de pago de Workers es la salida |
| Un solo desarrollador y soporte a clientes | Medio | Respaldo y CSV para que el cliente nunca dependa de nosotros |
| Instalar fuera de la Play Store (APK) en teléfonos de clientes | Medio | Decidir distribución (P-20) |

## 11. Propuesta de fases

Cada fase se cierra con criterios verificados, como en MyMoney. **El modelo de datos se hace listo para sincronizar desde la fase 1**, aunque la sincronización llegue en la 3.

| Fase | Qué entrega | Por qué en ese orden |
| --- | --- | --- |
| **0. Descubrimiento** | Repositorio nuevo, respuestas a las preguntas 🔴, glosario aprobado, 30+ frases reales del cliente | Aquí es donde todo falla: no se programa sin esto |
| **1a. Diseño** ✅ | Prototipo visual navegable de las pantallas principales (registrar, tarjeta, evento, tableros, cliente) para que el product owner lo apruebe. **Aprobado el 2026-12-20:** [prototipo](https://claude.ai/artifact/At6U3mwYSPsrrnYXretHj2) | El diseño se decide antes de programar pantallas (RNF-12) |
| **1. Negocio en un teléfono** | Negocio, cuentas predeterminadas, productos, ventas por voz, eventos con “¿del evento o fuera?”, tableros del negocio y del evento con filtros | Valida con el cliente lo más valioso rápido, reutilizando MyMoney |
| **2. Clientes, pedidos y pagos** | Clientes, pedidos por entregar, pagos parciales y totales, pérdidas, facturación por cliente, proveedores, utilidad (si hay costos) | Completa los tableros de la minuta |
| **3. Dos personas** | Inicio de sesión, invitación, sincronización con Cloudflare, auditoría | Lo más delicado técnicamente, con el modelo ya probado |
| **Después** | Roles, varios negocios por persona, inventario, Play Store | Solo si se piden |

### 11.1 Alcance congelado (decidido 2026-12-20)

El product owner pidió no seguir agregando (“tenemos gula de software”): esta versión es **solo lo que pidieron el cliente y el product owner** ([M], [L], [A]). Lo que el analista propuso por su cuenta queda fuera, en esta lista, para después y solo si alguien lo pide:

- Varias líneas de venta en una frase (RF-23).
- Pedidos del día a la vista y aviso la mañana de la entrega (RF-41c).
- Aviso de cobros vencidos (RF-44).
- Ventas por día y producto más vendido (la comparación entre eventos sí entró: RF-63).
- Reportes para contador.
- Versión web (quitada por el product owner).
- Roles, varios negocios por persona, inventario, Play Store (ya estaban fuera).

Cualquier idea nueva entra primero aquí, no al desarrollo.

**Alternativa a decidir (D-02):** si que el socio vea los datos es lo primero que el cliente necesita, la fase 3 sube a la 2. Más riesgo, pero entrega lo que más pidieron.

## 12. Decisiones pendientes del product owner

| ID | Decisión | Recomendación del analista |
| --- | --- | --- |
| D-01 | ~~Cambiar la regla “todo local”~~ | **Resuelto:** app aparte; MyMoney no cambia |
| D-02 | Orden de fases (dos personas antes o después) | Después: validar el modelo primero |
| D-03 | ~~Misma app o aparte~~ | **Resuelto:** aparte, con su repositorio y sus sesiones |
| D-04 | Nombre del producto | Abierto |

## 13. Bitácora de cambios de este documento

| Fecha | Cambio |
| --- | --- |
| 2026-12-20 | Borrador 1 a partir de la minuta y la llamada |
| 2026-12-20 | [A] Fase 1a cerrada: el product owner aprobó el prototipo de 6 pantallas (captura con evento, pregunta del gasto, pedido y voucher, tablero del negocio, tablero del evento, comparar eventos). Modo oscuro: mismos tokens, se hace al construir |
| 2026-12-20 | [A] Diseño bonito: prototipo visual aprobado por el product owner antes de construir pantallas (RNF-12, fase 1a) |
| 2026-12-20 | [A] P-05 resuelta: puede haber varios eventos activos a la vez; la tarjeta ofrece los abiertos (RF-36) |
| 2026-12-20 | [A] P-21 resuelta: depende del producto; cada dueño configura sus productos y decide si tienen variantes con precio propio (RF-20a) |
| 2026-12-20 | [A] P-04 resuelta: con un evento activo se asume “del evento”, pero siempre se muestra la tarjeta para guardar, sin autoguardado (RF-32) |
| 2026-12-20 | Corpus: 2 frases reales (F-01, F-02) y 28 generadas en su estilo (G-01 a G-28) [S] |
| 2026-12-20 | [A] P-11 resuelta: la ganancia se calcula con lo cobrado (pagos recibidos − gastos); por cobrar y pérdidas se muestran aparte |
| 2026-12-20 | [A] P-08 resuelta: el cliente es opcional; solo se pide cuando la venta queda pendiente de pago. Las ventas sin nombre son “de mostrador” |
| 2026-12-20 | [A] P-06 resuelta: los gastos generales del evento (transporte, gas) son operativos del evento y no se reparten; cada producto carga solo sus gastos asignados |
| 2026-12-20 | [A] Comparar eventos (pasado vs. actual) y periodos largos (últimos 6 meses) dentro del alcance (RF-63, RF-64) |
| 2026-12-20 | [A] Sin versión web: solo Android. Tableros con filtros de periodo (semana, quincena, mes) como MyMoney, para el negocio y para cada evento (RF-60 a RF-62) |
| 2026-12-20 | [A] Es para control interno: sin facturación fiscal (P-09) |
| 2026-12-20 | Alcance congelado para esta versión (11.1): lo propuesto por el analista pasa a “después” |
| 2026-12-20 | [A] Si un gasto del evento no dice el producto, la app lo pregunta junto con “¿del evento o fuera?” en un solo toque (RF-25b) |
| 2026-12-20 | Costo y utilidad [A]: en evento, gastos del evento repartidos entre sus productos; fuera de evento, costo promedio por unidad en el producto. Falta la regla de reparto (P-06) |
| 2026-12-20 | Aclaraciones del product owner: proyecto aparte de MyMoney y Atomic; voucher = pago por cliente y venta (total, parcial o pérdida); pedidos para una fecha, sin entregar ni pagar, que se reconocen al entregar o pagar |
