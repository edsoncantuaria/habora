<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { ChevronDown, ChevronUp } from "lucide-vue-next";

export interface PickerOption {
  value: string;
  label: string;
}
const props = defineProps<{
  modelValue: string;
  options: PickerOption[];
  label?: string;
  invalid?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [string] }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const current = computed(
  () => props.options.find((o) => o.value === props.modelValue)?.label ?? "—",
);
function choose(value: string) {
  emit("update:modelValue", value);
  open.value = false;
}
function onDocClick(event: MouseEvent) {
  if (root.value && !root.value.contains(event.target as Node))
    open.value = false;
}
document.addEventListener("click", onDocClick);
onBeforeUnmount(() => document.removeEventListener("click", onDocClick));
</script>
<template>
  <div ref="root" class="picker">
    <button
      type="button"
      class="picker-button"
      :aria-label="label"
      :aria-expanded="open"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="open = !open"
    >
      <span>{{ current }}</span>
      <ChevronUp v-if="open" :size="14" aria-hidden="true" />
      <ChevronDown v-else :size="14" aria-hidden="true" />
    </button>
    <div v-if="open" class="picker-menu" role="listbox">
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        role="option"
        :aria-selected="option.value === modelValue"
        :class="{ active: option.value === modelValue }"
        @click="choose(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>
</template>
