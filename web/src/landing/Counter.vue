<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { prefersReducedMotion } from "../ui";

const props = defineProps<{
  value: number;
  format: (n: number) => string;
  /** Só começa a rolar quando entra na tela. */
  onView?: boolean;
}>();
const shown = ref(props.onView ? 0 : props.value);
const root = ref<HTMLElement | null>(null);
let frame = 0;
let observer: IntersectionObserver | null = null;

function roll(to: number) {
  cancelAnimationFrame(frame);
  if (prefersReducedMotion()) {
    shown.value = to;
    return;
  }
  const from = shown.value;
  const start = performance.now();
  const duration = 900;
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / duration);
    shown.value = from + (to - from) * (1 - Math.pow(1 - p, 3));
    if (p < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
onMounted(() => {
  if (!props.onView) return;
  if (prefersReducedMotion() || !root.value) {
    shown.value = props.value;
    return;
  }
  observer = new IntersectionObserver((entries) => {
    if (!entries[0]?.isIntersecting) return;
    observer?.disconnect();
    roll(props.value);
  });
  observer.observe(root.value);
});
watch(
  () => props.value,
  (to) => roll(to),
);
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
});
</script>
<template>
  <span ref="root" class="counter">{{ format(shown) }}</span>
</template>
