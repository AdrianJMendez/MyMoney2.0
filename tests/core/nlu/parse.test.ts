import { parse, type ExpenseDraft, type ParseContext, type SaleDraft } from '@/core/nlu';

import { corpusContext } from '../../corpus/context';
import phrases from '../../corpus/phrases.json';

const noEvents: ParseContext = {
  ...corpusContext,
  events: corpusContext.events.map((e) => ({ ...e, status: 'closed' as const })),
};

describe('parse', () => {
  it('returns nothing for an empty phrase and an unknown draft for noise', () => {
    expect(parse('   ', corpusContext).drafts).toEqual([]);
    expect(parse('hola buenas', corpusContext).drafts[0].kind).toBe('unknown');
  });

  it('records an expense for the business when no event is open', () => {
    const [draft] = parse('Gastamos 300 en gas', noEvents).drafts as ExpenseDraft[];
    expect(draft).toMatchObject({ destination: 'outside', amount: 30000 });
    expect(draft.eventId).toBeUndefined();
    expect(draft.questions).toEqual([]);
  });

  it('asks for the amount when the phrase has none', () => {
    const [draft] = parse('Compramos harina', corpusContext).drafts;
    expect(draft.questions.map((q) => q.field)).toContain('amount');
    expect(draft.confidence).toBeLessThan(0.9);
  });

  it('reads a price after "por" as the total of the line', () => {
    const [draft] = parse('Vendí 4 platos de arroz por 300', corpusContext).drafts as SaleDraft[];
    expect(draft.total).toBe(30000);
    expect(draft.lines[0].unitPrice).toBe(7500);
  });

  it('takes a past date and a named bank account', () => {
    const [draft] = parse('Ayer vendimos 2 quesadillas con la BAC', corpusContext)
      .drafts as SaleDraft[];
    expect(draft).toMatchObject({ soldOn: '2026-12-19', accountId: 'bac', total: 15000 });
  });

  it('gives full confidence to a complete counter sale', () => {
    expect(parse('Vendí 3 quesadillas', corpusContext).drafts[0].confidence).toBe(1);
  });

  it('parses a phrase in well under 10 ms on average', () => {
    const texts = (phrases as { text: string }[]).map((p) => p.text);
    const rounds = Math.ceil(1000 / texts.length);
    const started = performance.now();
    for (let round = 0; round < rounds; round++) texts.forEach((t) => parse(t, corpusContext));
    expect((performance.now() - started) / (rounds * texts.length)).toBeLessThan(10);
  });
});
