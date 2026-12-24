<script setup lang="ts">
import { ref, watch } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";
import { t } from "../i18n";
import { isBrMonth, maskMonth, shiftMonth } from "../lib/masks";
import MaskInput from "./MaskInput.vue";

const props = defineProps<{ modelValue: string; label: string }>();
const emit = defineEmits<{ "update:modelValue": [string] }>();
const draft = ref(props.modelValue);
watch(
  () => props.modelValue,
  (value) => (draft.value = value),
);
// Só um mês completo e válido muda o período; o resto é rascunho.
function onDraft(value: string) {
  draft.value = value;
  if (isBrMonth(value)) emit("update:modelValue", value);
}
</script>
<template>
  <div class="month-stepper">
    <button
      type="button"
      class="icon-btn"
      :aria-label="t('prevMonth')"
      @click="emit('update:modelValue', shiftMonth(modelValue, -1))"
    >
      <ChevronLeft :size="16" aria-hidden="true" />
    </button>
    <label>
      <span class="visually-hidden">{{ label }}</span>
      <MaskInput
        :model-value="draft"
        :mask="maskMonth"
        inputmode="numeric"
        :aria-label="label"
        :aria-invalid="isBrMonth(draft) ? undefined : 'true'"
        @update:model-value="onDraft"
        @blur="draft = modelValue"
      />
    </label>
    <button
      type="button"
      class="icon-btn"
      :aria-label="t('nextMonth')"
      @click="emit('update:modelValue', shiftMonth(modelValue, 1))"
    >
      <ChevronRight :size="16" aria-hidden="true" />
    </button>
  </div>
</template>
