<script setup lang="ts">
withDefaults(defineProps<{ size?: number; tone?: "light" | "rail" }>(), {
  size: 22,
  tone: "light",
});
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    class="logo-mark"
  >
    <path d="M4 21V9" stroke="currentColor" stroke-width="2" />
    <path
      d="M10 21V3"
      :stroke="tone === 'rail' ? '#F2B04E' : '#9F1239'"
      stroke-width="2"
    />
    <path d="M16 21V12" stroke="currentColor" stroke-width="2" />
    <path d="M2 21h20" stroke="currentColor" stroke-width="2" />
    <path
      d="M8.2 7h3.6M8.2 11h3.6M8.2 15h3.6"
      :stroke="tone === 'rail' ? '#F2B04E' : '#9F1239'"
      stroke-width="1.4"
    />
  </svg>
</template>
