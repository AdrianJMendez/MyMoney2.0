import { classify } from '@/core/nlu/intent';
import { tokenizeText } from '@/core/nlu/normalize';

const kind = (text: string) => classify(tokenizeText(text), text);

describe('classify', () => {
  it('tells sales, expenses, payments, deliveries and write-offs apart by the verb', () => {
    expect(kind('vendimos 3 pasteles')).toBe('sale');
    expect(kind('Doña Marta pidió 2 pasteles')).toBe('sale');
    expect(kind('pagamos la luz')).toBe('expense');
    expect(kind('compré harina')).toBe('expense');
    expect(kind('Isaac nos pagó 200')).toBe('payment');
    expect(kind('Isaac nos dio 200 de adelanto')).toBe('payment');
    expect(kind('nos transfirieron 700')).toBe('payment');
    expect(kind('ya entregamos los pasteles')).toBe('delivery');
    expect(kind('no le voy a cobrar a Isaac')).toBe('write-off');
    expect(kind('lo de Isaac ya no lo vamos a cobrar')).toBe('write-off');
  });

  it('keeps the sale when the phrase also says who paid', () => {
    expect(kind('vendimos 4 pasteles, 2 nos los pagaron')).toBe('sale');
  });

  it('reads event commands, product settings and questions', () => {
    expect(kind('empezamos el evento de navidad')).toBe('event-start');
    expect(kind('terminó el evento')).toBe('event-close');
    expect(kind('agrega el pastel de chocolate a 380')).toBe('product-new');
    expect(kind('esto no es del evento')).toBe('not-event');
    expect(kind('¿quién nos debe?')).toBe('query');
    expect(kind('cuanto ganamos esta quincena')).toBe('query');
  });

  it('leaves price and cost phrases to the parser, which needs the product', () => {
    expect(kind('el plato de arroz nos sale como en 45')).toBe('product-cost');
    expect(kind('para navidad el pastel va a 400')).toBe('event-price');
  });
});
