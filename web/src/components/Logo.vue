<script setup lang="ts">
import { Building2 } from "lucide-vue-next";
defineProps<{ size?: number }>();
</script>
<template>
  <Building2
    :size="size ?? 20"
    :stroke-width="1.8"
    class="logo-mark"
    aria-hidden="true"
  />
</template>
