import type { Account } from '@/core/domain';

// The accounts of MyMoney's corpus, kept to reuse its account-extractor tests unchanged.
const account = (id: string, name: string, type: Account['type']): Account => ({
  id,
  name,
  type,
  archived: false,
});

const aliases = (accountId: string, ...names: string[]) =>
  names.map((alias) => ({ alias, accountId, hits: 0 }));

export const accountsFixture = {
  accounts: [
    account('bac', 'BAC', 'bank'),
    account('ficohsa', 'Ficohsa', 'bank'),
    account('atlantida', 'Atlántida', 'bank'),
    account('atlantida_card', 'Tarjeta Atlántida', 'card'),
    account('cash', 'Efectivo', 'cash'),
  ],
  aliases: [
    ...aliases('bac', 'bac', 'vac'),
    ...aliases('ficohsa', 'ficohsa'),
    ...aliases('atlantida', 'atlantida'),
    ...aliases('atlantida_card', 'tarjeta atlantida'),
    ...aliases('cash', 'efectivo', 'cash', 'en efectivo', 'billete'),
  ],
};
