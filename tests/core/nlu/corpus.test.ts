import { parse, type Draft } from '@/core/nlu';

import { corpusContext } from '../../corpus/context';
import phrases from '../../corpus/phrases.json';

// The corpus is the definition of "works" (requisitos, section 7). Each expectation lists
// only the fields it cares about. Extra keys: `null` means the field must be absent,
// `questionFields` lists questions the card must ask, `noQuestions` means it asks none.
type Expected = Record<string, unknown> & { questionFields?: string[]; noQuestions?: boolean };

function check(draft: Draft | undefined, expected: Expected): void {
  expect(draft).toBeDefined();
  if (!draft) return;
  const { questionFields, noQuestions, ...fields } = expected;
  const record = draft as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields)) {
    if (value === null) expect([key, record[key]]).toEqual([key, undefined]);
    else expect({ [key]: record[key] }).toMatchObject({ [key]: value });
  }
  const asked = draft.questions.map((question) => question.field);
  if (questionFields) expect(asked).toEqual(expect.arrayContaining(questionFields));
  if (noQuestions) expect(asked).toEqual([]);
}

describe.each(phrases as { id: string; text: string; expect: Expected[] }[])(
  '$id: $text',
  ({ text, expect: expected }) => {
    it('parses as expected', () => {
      const { drafts } = parse(text, corpusContext);
      expect(drafts).toHaveLength(expected.length);
      expected.forEach((draftExpectation, index) => check(drafts[index], draftExpectation));
    });
  },
);
