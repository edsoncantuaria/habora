<script setup lang="ts">
import { ref } from "vue";
import { ChevronDown } from "lucide-vue-next";

const props = defineProps<{
  title: string;
  summary?: string;
  startOpen?: boolean;
}>();
const open = ref(Boolean(props.startOpen));
const bodyId = `disc-${Math.random().toString(36).slice(2, 8)}`;
</script>
<template>
  <div class="disclosure" :class="{ open }">
    <button
      type="button"
      class="disclosure-head"
      :aria-expanded="open"
      :aria-controls="bodyId"
      @click="open = !open"
    >
      <span>
        <strong>{{ title }}</strong>
        <small v-if="summary && !open">{{ summary }}</small>
      </span>
      <ChevronDown :size="15" aria-hidden="true" />
    </button>
    <div v-show="open" :id="bodyId" class="disclosure-body">
      <slot />
    </div>
  </div>
</template>
