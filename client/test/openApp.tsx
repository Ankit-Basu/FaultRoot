import { render } from '@testing-library/react';
import { queryClient } from '@/api/queryClient';
import { App } from '@/App';
import { router } from '@/router';

/** Shows the whole app at an address, with nothing left over from an earlier test. */
export async function openApp(path: string) {
  queryClient.clear();
  await router.navigate(path);
  render(<App />);
}
