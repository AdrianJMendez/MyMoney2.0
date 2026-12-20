import { extractFuture } from '@/core/nlu/extractors/future';
import { tokenizeText } from '@/core/nlu/normalize';

const today = '2026-12-20'; // Sunday
const none = () => false;
const future = (text: string) => extractFuture(tokenizeText(text), today, none);

describe('extractFuture', () => {
  it('reads a delivery day: the next one after today', () => {
    expect(future('2 pasteles para el sabado')).toEqual(
      expect.objectContaining({ role: 'deliver', date: '2026-12-26' }),
    );
    expect(future('un pastel para el domingo')?.date).toBe('2026-12-27');
    expect(future('para mañana')?.date).toBe('2026-12-21');
    expect(future('para pasado mañana')?.date).toBe('2026-12-22');
    expect(future('para el 24')?.date).toBe('2026-12-24');
    expect(future('para el 5')?.date).toBe('2027-01-05');
  });

  it('reads a payment day after "paga"', () => {
    expect(future('nos paga el viernes')).toEqual(
      expect.objectContaining({ role: 'due', date: '2026-12-25' }),
    );
    expect(future('me paga el lunes')?.date).toBe('2026-12-21');
  });

  it('ignores days in the past and prices', () => {
    expect(future('el viernes vendimos')).toBeNull();
    expect(future('para el pastel de 350')).toBeNull();
  });
});
