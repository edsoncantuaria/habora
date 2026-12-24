<script setup lang="ts">
import { ref, watch } from "vue";
import { api } from "../../api";
import Modal from "../../components/Modal.vue";
import UnitPicker from "../../components/UnitPicker.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import type { Resident, Unit } from "../../types";
import { fail, toast } from "../../ui";

const props = defineProps<{
  condoId: string;
  units: Unit[];
  residents: Resident[];
}>();
const emit = defineEmits<{ close: []; saved: []; unitCreated: [] }>();
const form = ref({
  description: "",
  carrier: "",
  receivedBy: "",
  unitId: "",
});
const unitMissing = ref(false);
watch(
  () => props.units,
  (units) => (form.value.unitId ||= units[0]?.id ?? ""),
  { immediate: true },
);

async function save() {
  unitMissing.value = !form.value.unitId;
  if (unitMissing.value) return;
  try {
    await api(`/api/condos/${props.condoId}/packages`, {
      method: "POST",
      body: form.value,
    });
    toast(t("packageSaved"));
    emit("saved");
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="t('newPackage')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <label
        >{{ t("packageDescription")
        }}<input v-model="form.description" required
      /></label>
      <div class="form-row">
        <div class="field">
          <span>{{ t("unit") }}</span>
          <UnitPicker
            v-model="form.unitId"
            :condo-id="condoId"
            :units="units"
            :residents="residents"
            @created="emit('unitCreated')"
          />
          <span
            v-if="unitMissing && !form.unitId"
            class="field-error"
            role="alert"
            >{{ t("chooseUnit") }}</span
          >
        </div>
        <label>{{ t("carrier") }}<input v-model="form.carrier" /></label>
      </div>
      <label>{{ t("receivedBy") }}<input v-model="form.receivedBy" /></label>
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
