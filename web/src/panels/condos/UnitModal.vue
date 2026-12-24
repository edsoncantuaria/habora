<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../api";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { maskFraction } from "../../lib/masks";
import type { Unit } from "../../types";
import { fail, parsePctToPpm, ppmToPct, toast } from "../../ui";

const props = defineProps<{ condoId: string; unit?: Unit | null }>();
const emit = defineEmits<{ close: []; saved: [string] }>();
const form = ref({
  label: props.unit?.label ?? "",
  block: props.unit?.block ?? "",
  fractionPct: props.unit ? ppmToPct(props.unit.fractionPpm) : "",
});

async function save() {
  try {
    const data = await api<{ unit: Unit }>(
      props.unit
        ? `/api/units/${props.unit.id}`
        : `/api/condos/${props.condoId}/units`,
      {
        method: props.unit ? "PUT" : "POST",
        body: {
          label: form.value.label,
          block: form.value.block,
          fractionPpm: parsePctToPpm(form.value.fractionPct),
        },
      },
    );
    toast(t("unitSaved"));
    emit("saved", data.unit.id);
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="unit ? t('editUnit') : t('newUnit')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <div class="form-row">
        <label
          >{{ t("unitLabel") }}<input v-model="form.label" required
        /></label>
        <label>{{ t("block") }}<input v-model="form.block" /></label>
      </div>
      <label>
        {{ t("fractionPct") }}
        <MaskInput
          v-model="form.fractionPct"
          :mask="maskFraction"
          inputmode="decimal"
          required
        />
      </label>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy">
          {{ t("save") }}
        </button>
      </div>
    </form>
  </Modal>
</template>
