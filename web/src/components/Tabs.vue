<script setup lang="ts">
export interface TabItem {
  value: string;
  label: string;
}
const props = defineProps<{
  modelValue: string;
  items: TabItem[];
  label: string;
}>();
const emit = defineEmits<{ "update:modelValue": [string] }>();

function onKey(event: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const at = props.items.findIndex((i) => i.value === props.modelValue);
  const next = (at + step + props.items.length) % props.items.length;
  emit("update:modelValue", props.items[next].value);
  const list = (event.currentTarget as HTMLElement).children;
  (list[next] as HTMLElement).focus();
}
</script>
<template>
  <div class="detail-tabs" role="tablist" :aria-label="label" @keydown="onKey">
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      role="tab"
      class="tab"
      :class="{ active: item.value === modelValue }"
      :aria-selected="item.value === modelValue"
      :tabindex="item.value === modelValue ? 0 : -1"
      @click="emit('update:modelValue', item.value)"
    >
      {{ item.label }}
    </button>
  </div>
</template>
