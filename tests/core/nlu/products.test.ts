import type { Product } from '@/core/domain';
import { buildProductEntries, findProducts } from '@/core/nlu/extractors/products';
import { tokenizeText } from '@/core/nlu/normalize';

const products: Product[] = [
  {
    id: 'cake',
    name: 'Pastel',
    price: 35000,
    active: true,
    variants: [
      { id: 'vanilla', productId: 'cake', name: 'Vainilla' },
      { id: 'tres', productId: 'cake', name: 'Tres leches', price: 42000 },
    ],
  },
  { id: 'rice', name: 'Plato de arroz', price: 8000, active: true, variants: [] },
  { id: 'old', name: 'Tamal', price: 2500, active: false, variants: [] },
];
const entries = buildProductEntries(products, [{ alias: 'arroz', productId: 'rice' }]);
const none = () => false;

function find(text: string) {
  return findProducts(tokenizeText(text), entries, none).map(
    ({ productId, variantId, quantity }) => ({ productId, variantId, quantity }),
  );
}

describe('findProducts', () => {
  it('reads singular and plural names with their quantity', () => {
    expect(find('vendimos 3 pasteles')).toEqual([
      { productId: 'cake', variantId: undefined, quantity: 3 },
    ]);
    expect(find('vendi un pastel')).toEqual([
      { productId: 'cake', variantId: undefined, quantity: 1 },
    ]);
    expect(find('se vendieron diez platos de arroz')).toEqual([
      { productId: 'rice', variantId: undefined, quantity: 10 },
    ]);
  });

  it('prefers the longest name over an alias inside it', () => {
    expect(find('5 platos de arroz')).toHaveLength(1);
    expect(find('40 libras de arroz')).toEqual([
      { productId: 'rice', variantId: undefined, quantity: undefined },
    ]);
  });

  it('leaves the quantity out when the phrase only points at the product', () => {
    expect(find('ya entregamos los pasteles')).toEqual([
      { productId: 'cake', variantId: undefined, quantity: undefined },
    ]);
  });

  it('reads the variant after the product, even when it starts with a number word', () => {
    expect(find('2 pasteles de tres leches')).toEqual([
      { productId: 'cake', variantId: 'tres', quantity: 2 },
    ]);
    expect(find('un pastel de vainilla')).toEqual([
      { productId: 'cake', variantId: 'vanilla', quantity: 1 },
    ]);
  });

  it('keeps an unknown variant as words for a new product', () => {
    const [match] = findProducts(
      tokenizeText('agrega el pastel de chocolate a 380'),
      entries,
      none,
    );
    expect(match.extraWords).toEqual(['chocolate']);
  });

  it('ignores inactive products', () => {
    expect(find('vendi 2 tamales')).toEqual([]);
  });
});
