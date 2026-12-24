<script setup lang="ts">
import { computed, ref } from "vue";
import { t } from "../i18n";
import { maskPhone } from "../lib/masks";
import { unitName } from "../lib/units";
import UnitModal from "../panels/condos/UnitModal.vue";
import type { Resident, Unit } from "../types";
import Picker from "./Picker.vue";

/** Seletor de unidade com cadastro na hora e o morador responsável à vista. */
const props = defineProps<{
  modelValue: string;
  condoId: string;
  units: Unit[];
  label?: string;
  /** Opção sem unidade (área comum, sem destino). */
  noneLabel?: string;
  residents?: Resident[];
}>();
const emit = defineEmits<{ "update:modelValue": [string]; created: [] }>();
const adding = ref(false);
const options = computed(() => [
  ...(props.noneLabel !== undefined
    ? [{ value: "", label: props.noneLabel }]
    : []),
  ...props.units.map((u) => ({ value: u.id, label: unitName(u) })),
]);
const living = computed(() =>
  (props.residents ?? []).filter((r) => r.unitId === props.modelValue),
);
function onSaved(id: string) {
  emit("created");
  emit("update:modelValue", id);
}
</script>
<template>
  <Picker
    :model-value="modelValue"
    :label="label ?? t('unit')"
    :options="options"
    :create-label="t('newUnit')"
    @update:model-value="(v: string) => emit('update:modelValue', v)"
    @create="adding = true"
  />
  <span v-if="living.length" class="cell-sub">
    {{
      living
        .map((r) => [r.name, maskPhone(r.phone)].filter(Boolean).join(" "))
        .join(", ")
    }}
  </span>
  <UnitModal
    v-if="adding"
    :condo-id="condoId"
    @close="adding = false"
    @saved="onSaved"
  />
</template>
