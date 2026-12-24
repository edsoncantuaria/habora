<script setup lang="ts">
import { computed } from "vue";
import { ChevronDown, ChevronUp, Plus } from "lucide-vue-next";
import { useDropdown } from "../lib/dropdown";

export interface PickerOption {
  value: string;
  label: string;
}
const props = defineProps<{
  modelValue: string;
  options: PickerOption[];
  label?: string;
  invalid?: boolean;
  /** Rótulo da ação de cadastro; sem cadastro nenhum, ela vira o próprio campo. */
  createLabel?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [string]; create: [] }>();
const { open, anchor, menu, close } = useDropdown();
const current = computed(
  () => props.options.find((o) => o.value === props.modelValue)?.label ?? "—",
);
const isEmpty = computed(() => !props.options.some((o) => o.value !== ""));
function choose(value: string) {
  emit("update:modelValue", value);
  close(true);
}
function create() {
  close(true);
  emit("create");
}
</script>
<template>
  <div class="picker">
    <button
      v-if="createLabel && isEmpty"
      type="button"
      class="btn ghost picker-create"
      @click="emit('create')"
    >
      <Plus :size="14" aria-hidden="true" />{{ createLabel }}
    </button>
    <button
      v-else
      ref="anchor"
      type="button"
      class="picker-button"
      :aria-label="label"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="open = !open"
    >
      <span>{{ current }}</span>
      <ChevronUp v-if="open" :size="14" aria-hidden="true" />
      <ChevronDown v-else :size="14" aria-hidden="true" />
    </button>
    <Teleport to="body">
      <div v-if="open" ref="menu" class="picker-menu floating" @click.stop>
        <div role="listbox" :aria-label="label">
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
        <button
          v-if="createLabel"
          type="button"
          class="picker-add"
          @click="create"
        >
          <Plus :size="14" aria-hidden="true" />{{ createLabel }}
        </button>
      </div>
    </Teleport>
  </div>
</template>
