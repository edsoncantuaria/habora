<script setup lang="ts">
import { KeyRound } from "lucide-vue-next";
withDefaults(defineProps<{ size?: number; tone?: "light" | "rail" }>(), {
  size: 28,
  tone: "light",
});
</script>
<template>
  <span
    class="logo-arch"
    :class="`tone-${tone}`"
    :style="{ '--logo-w': `${size}px` }"
    aria-hidden="true"
  >
    <KeyRound :size="Math.round(size * 0.58)" :stroke-width="1.9" />
  </span>
</template>
