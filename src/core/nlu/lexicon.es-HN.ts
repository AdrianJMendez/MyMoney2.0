// Seed words of Honduran small-business Spanish, normalized: lowercase and without accents.

export const SALE_VERBS = new Set([
  'vendi',
  'vendimos',
  'vendio',
  'vendieron',
  'vendemos',
  'vendo',
  'vendiste',
]);
/** The customer orders: the sale is an order to deliver (RF-41a). */
export const ORDER_VERBS = new Set([
  'pidio',
  'pidieron',
  'encargo',
  'encargaron',
  'aparto',
  'apartaron',
]);
/** First person: we paid or bought, so it is an expense. */
export const EXPENSE_VERBS = new Set([
  'gaste',
  'gastamos',
  'compre',
  'compramos',
  'pague',
  'pagamos',
  'invertimos',
  'invierte',
]);
/** Someone else paid us. "Canceló" means "paid off" in Honduras. */
export const PAYMENT_VERBS = new Set([
  'pago',
  'pagaron',
  'abono',
  'abonaron',
  'dio',
  'dieron',
  'transfirio',
  'transfirieron',
  'deposito',
  'depositaron',
  'cancelo',
  'cancelaron',
]);
export const PAYMENT_NOUNS = new Set(['adelanto', 'abono', 'anticipo', 'prima']);
export const DELIVERY_VERBS = new Set(['entregue', 'entregamos', 'entrego', 'entregaron']);
export const EVENT_START_VERBS = new Set([
  'empezo',
  'empezamos',
  'comenzo',
  'comenzamos',
  'arranco',
  'arrancamos',
  'abrimos',
  'inicio',
  'iniciamos',
]);
export const EVENT_CLOSE_VERBS = new Set([
  'termino',
  'terminamos',
  'cerramos',
  'cerro',
  'acabo',
  'acabamos',
  'finalizo',
  'finalizamos',
]);
export const PRODUCT_NEW_VERBS = new Set([
  'agrega',
  'agregar',
  'agregue',
  'agregale',
  'anade',
  'anadir',
]);
export const COST_VERBS = new Set(['sale', 'cuesta', 'sales', 'cuestan', 'salen']);
export const QUESTION_WORDS = new Set([
  'cuanto',
  'cuantos',
  'cuanta',
  'quien',
  'quienes',
  'que',
  'cuales',
]);
export const EVENT_WORD = 'evento';
export const HALF_WORDS = new Set(['mitad']);
export const FULL_WORDS = new Set(['todo', 'resto', 'completo', 'total']);
/** Courtesy titles before a name: "doña Marta", "don Chepe". */
export const HONORIFICS = new Set(['don', 'dona', 'senora', 'senor', 'sra', 'sr', 'nina', 'profe']);

/** Function words: never a product, a name or the start of a note. */
export const STOPWORDS = new Set([
  'a',
  'al',
  'de',
  'del',
  'desde',
  'hacia',
  'en',
  'con',
  'por',
  'para',
  'y',
  'e',
  'o',
  'u',
  'que',
  'el',
  'la',
  'los',
  'las',
  'un',
  'una',
  'unos',
  'unas',
  'mi',
  'mis',
  'me',
  'le',
  'lo',
  'nos',
  'se',
  'su',
  'sus',
  'es',
  'fue',
  'ya',
  'total',
  'hoy',
  'ayer',
  'esto',
]);

export const WEEKDAYS = new Map<string, number>([
  ['domingo', 0],
  ['lunes', 1],
  ['martes', 2],
  ['miercoles', 3],
  ['jueves', 4],
  ['viernes', 5],
  ['sabado', 6],
]);

export const MONTHS = new Map<string, number>([
  ['enero', 1],
  ['febrero', 2],
  ['marzo', 3],
  ['abril', 4],
  ['mayo', 5],
  ['junio', 6],
  ['julio', 7],
  ['agosto', 8],
  ['septiembre', 9],
  ['setiembre', 9],
  ['octubre', 10],
  ['noviembre', 11],
  ['diciembre', 12],
]);

export const PERIOD_WORDS = new Map<string, 'week' | 'fortnight' | 'month'>([
  ['semana', 'week'],
  ['quincena', 'fortnight'],
  ['mes', 'month'],
]);
