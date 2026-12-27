// Backend entry (fixed path). Routes of the equipment-loan demo, mounted at /api/modules/showcase/.
import type { ModuleContext } from '@wadeck-app/app-core-sdk';
import { AssetStore, ReservationStore, StoreError, type AssetInput, type ReservationInput } from './store.js';

// The text of a thrown value: the message of an Error, otherwise the value as text.
function getErrorMessage(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

interface Reply {
  code(status: number): Reply;
  send(body: unknown): unknown;
}

export default function setup(ctx: ModuleContext): void {
  // Reset on every load: the demo data is disposable.
  const store = new AssetStore();
  const reservations = new ReservationStore(store);

  // The demo store answers in microseconds, so a button that waits for it would flash and its wait animation could never be seen.
  // Writes take this long, like a real backend would.
  const WRITE_LATENCY_MS = 900;
  const slow = (): Promise<void> => new Promise(resolve => ctx.setTimeout(resolve, WRITE_LATENCY_MS));

  // A store refusal becomes its HTTP status and a message the page shows as is; anything else is a bug and rethrown.
  function guarded(reply: Reply, run: () => unknown): unknown {
    try {
      return reply.send(run());
    } catch (error) {
      if (error instanceof StoreError) {
        return reply.code(error.httpStatus).send({ error: getErrorMessage(error) });
      }
      throw error;
    }
  }

  // The update test of app-core-cli reads this (see module-authoring.md, "Update test of app-core-cli"). Without it the
  // module is tested through its pages, and the States page fails on purpose (503 on /fail/long).
  ctx.registerRoute('GET', '/health', (_req, reply) =>
    // Nothing outside the process to test, and the demo data may be emptied by the user: the backend answering is the check.
    reply.send({ ok: true, checks: [{ name: 'backend answers', ok: true }] })
  );

  // The figures next to the "Assets" and "Reservations" menu entries (manifest "count": route + field). Under /counts so they never meet /assets/:id.
  ctx.registerRoute('GET', '/counts/loaned', (_req, reply) => reply.send({ loaned: store.list({ status: 'loaned' }).length }));
  ctx.registerRoute('GET', '/counts/reservations', (_req, reply) => reply.send({ total: reservations.list().length }));

  ctx.registerRoute('GET', '/ping',(_req, reply) => reply.send({ ok: true, at: new Date().toISOString() }));

  // Routes that fail on demand, to show how errors reach the user (toasts, source errors) and a slow one for loading states.
  const FAILURES: Record<string, { status: number; error: string }> = {
    short: { status: 500, error: 'Something went wrong.' },
    long: {
      status: 503,
      error:
        'Could not load the data: the machine daemon is not running (no C:\\Users\\someone\\.config\\machine\\daemon.port.json): start it with `machine daemon` and retry. If it keeps failing, check the log of the service.',
    },
    word: { status: 502, error: `Upstream refused the request: ${'x'.repeat(100)}` },
  };
  ctx.registerRoute('POST', '/fail/:kind', (req, reply) => {
    const failure = FAILURES[req.params.kind];
    if (!failure) {
      return reply.code(404).send({ error: `Unknown failure "${req.params.kind}". Known: ${Object.keys(FAILURES).join(', ')}.` });
    }
    return reply.code(failure.status).send({ error: failure.error });
  });
  ctx.registerRoute('GET', '/fail/:kind', (req, reply) => {
    const failure = FAILURES[req.params.kind];
    return reply.code(failure?.status ?? 404).send({ error: failure?.error ?? 'Unknown failure.' });
  });
  // The wait of the "Button waits" page: long enough to watch every wait effect.
  ctx.registerRoute('POST', '/wait', async (_req, reply) => {
    await new Promise(resolve => ctx.setTimeout(resolve, 4000));
    return reply.send({ done: true });
  });
  ctx.registerRoute('GET', '/slow', async (_req, reply) => {
    await new Promise(resolve => ctx.setTimeout(resolve, 3000));
    return reply.send({ done: true });
  });

  // Options of the asset select of the reservation form, in the { value, label } shape the select reads.
  ctx.registerRoute('GET', '/asset-options', (_req, reply) =>
    reply.send({ items: store.list({}).map(a => ({ value: a.id, label: a.name })) })
  );
  ctx.registerRoute('GET', '/reservations', (_req, reply) => reply.send({ items: reservations.list() }));
  ctx.registerRoute('POST', '/reservations', async (req, reply) => {
    await slow();
    return guarded(reply as Reply, () => reservations.create((req.body ?? {}) as ReservationInput));
  });
  ctx.registerRoute('DELETE', '/reservations/:id', (req, reply) =>
    guarded(reply as Reply, () => {
      reservations.remove(req.params.id);
      return { ok: true };
    })
  );

  ctx.registerRoute('GET', '/assets', (req, reply) => {
    const query = (req.query ?? {}) as { search?: string; status?: string };
    return reply.send({ items: store.list(query) });
  });
  ctx.registerRoute('GET', '/assets/:id', (req, reply) => guarded(reply as Reply, () => store.get(req.params.id)));
  ctx.registerRoute('POST', '/assets', (req, reply) => guarded(reply as Reply, () => store.create((req.body ?? {}) as AssetInput)));
  ctx.registerRoute('PATCH', '/assets/:id', async (req, reply) => {
    await slow();
    return guarded(reply as Reply, () => store.update(req.params.id, (req.body ?? {}) as AssetInput));
  });
  ctx.registerRoute('DELETE', '/assets/:id', (req, reply) =>
    guarded(reply as Reply, () => {
      store.remove(req.params.id);
      return { ok: true };
    })
  );
  // "Someone else saved": makes the next save of an open edit page fail with 409, so the conflict is reproducible.
  ctx.registerRoute('POST', '/assets/:id/touch', async (req, reply) => {
    await slow();
    return guarded(reply as Reply, () => store.touch(req.params.id));
  });
}
