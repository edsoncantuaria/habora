<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { prefersReducedMotion } from "../ui";

const props = defineProps<{
  words: string[];
  suffix?: string;
  interval?: number;
}>();
const index = ref(0);
let timer = 0;
onMounted(() => {
  if (prefersReducedMotion() || props.words.length < 2) return;
  timer = window.setInterval(
    () => (index.value = (index.value + 1) % props.words.length),
    props.interval ?? 2600,
  );
});
onBeforeUnmount(() => window.clearInterval(timer));
</script>
<template>
  <span class="rotor">
    <span class="sr-only">{{ words[0] }}{{ suffix }}</span>
    <span
      v-for="(word, i) in words"
      :key="word"
      class="rotor-word"
      :class="{ on: i === index }"
      aria-hidden="true"
      >{{ word }}{{ suffix }}</span
    >
  </span>
</template>
