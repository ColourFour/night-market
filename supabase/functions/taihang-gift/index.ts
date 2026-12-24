import { handler } from './service.js';

Deno.serve(handler({
  env: (key: string) => Deno.env.get(key),
  request: fetch,
}));
