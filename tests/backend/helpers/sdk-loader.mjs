import { registerHooks } from 'node:module';

const mockUrl = new URL('./mock-sdk.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'sdk' || specifier === 'sdk/db' || specifier === 'sdk/api' || specifier === 'sdk/fetch') {
      return { shortCircuit: true, url: mockUrl };
    }
    return nextResolve(specifier, context);
  },
});
