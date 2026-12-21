import { ref } from "vue";

/** Impede reenvio enquanto o envio anterior não terminou; `busy` trava o botão de enviar. */
export function guarded<A extends unknown[]>(
  fn: (...args: A) => Promise<void>,
) {
  const busy = ref(false);
  async function run(...args: A): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    try {
      await fn(...args);
    } finally {
      busy.value = false;
    }
  }
  return { busy, run };
}
