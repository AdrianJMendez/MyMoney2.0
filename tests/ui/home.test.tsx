import { render, screen } from '@testing-library/react-native';

import Home from '../../app/index';
import { es } from '@/i18n/es';

test('home screen shows its title', async () => {
  await render(<Home />);
  expect(screen.getByText(es.home.title)).toBeTruthy();
});
