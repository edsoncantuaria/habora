<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../api";
import Modal from "../../components/Modal.vue";
import UnitPicker from "../../components/UnitPicker.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isValidTaxId, maskTaxId } from "../../lib/masks";
import type { Resident, Unit } from "../../types";
import { fail, toast } from "../../ui";

const props = defineProps<{
  condoId: string;
  units: Unit[];
  residents: Resident[];
}>();
const emit = defineEmits<{ close: []; saved: []; unitCreated: [] }>();
const form = ref({ name: "", document: "", purpose: "", unitId: "" });

// Portaria aceita RG ou passaporte: só formata quando é um CPF de verdade.
function formatDocument() {
  const value = form.value.document.trim();
  if (/^[\d.-]+$/.test(value) && value.replace(/\D/g, "").length === 11)
    if (isValidTaxId(value)) form.value.document = maskTaxId(value);
}
async function save() {
  formatDocument();
  try {
    await api(`/api/condos/${props.condoId}/visitors`, {
      method: "POST",
      body: { ...form.value, unitId: form.value.unitId || null },
    });
    toast(t("visitorSaved"));
    emit("saved");
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="t('newVisitor')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <label
        >{{ t("visitorName") }}<input v-model="form.name" required
      /></label>
      <div class="form-row">
        <label>
          {{ t("visitorDocument") }}
          <input v-model="form.document" @blur="formatDocument" />
        </label>
        <div class="field">
          <span>{{ t("unit") }}</span>
          <UnitPicker
            v-model="form.unitId"
            :condo-id="condoId"
            :units="units"
            :residents="residents"
            none-label="—"
            @created="emit('unitCreated')"
          />
        </div>
      </div>
      <label>{{ t("purpose") }}<input v-model="form.purpose" /></label>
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
