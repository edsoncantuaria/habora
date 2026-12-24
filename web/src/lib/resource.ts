import { onMounted, ref } from "vue";

/** Carregamento com estado de erro e descarte de resposta atrasada. */
export function useResource<T>(
  fetcher: () => Promise<T>,
  apply: (data: T) => void,
) {
  const loading = ref(true);
  const ready = ref(false);
  const error = ref("");
  let turn = 0;
  async function reload(): Promise<void> {
    const mine = ++turn;
    loading.value = true;
    try {
      const data = await fetcher();
      if (mine !== turn) return;
      apply(data);
      ready.value = true;
      error.value = "";
    } catch (err) {
      if (mine !== turn) return;
      error.value = err instanceof Error ? err.message : String(err);
    } finally {
      if (mine === turn) loading.value = false;
    }
  }
  onMounted(reload);
  return { loading, ready, error, reload };
}
