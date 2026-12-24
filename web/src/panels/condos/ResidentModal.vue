<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import Disclosure from "../../components/Disclosure.vue";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import PhotoField from "../../components/PhotoField.vue";
import Picker from "../../components/Picker.vue";
import UnitPicker from "../../components/UnitPicker.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isValidTaxId, maskPhone, maskTaxId } from "../../lib/masks";
import type { Resident, Unit } from "../../types";
import { fail, toast } from "../../ui";

const props = defineProps<{
  condoId: string;
  units: Unit[];
  resident?: Resident | null;
}>();
const emit = defineEmits<{ close: []; saved: []; unitCreated: [] }>();
const current = props.resident;
const form = ref({
  name: current?.name ?? "",
  unitId: current?.unitId ?? props.units[0]?.id ?? "",
  role: current?.role ?? "owner",
  email: current?.email ?? "",
  phone: maskPhone(current?.phone ?? ""),
  document: current?.document ?? "",
  photo: current?.photo ?? "",
});
const unitMissing = ref(false);
const badDocument = computed(
  () =>
    form.value.document !== (current?.document ?? "") &&
    !isValidTaxId(form.value.document),
);

async function save() {
  unitMissing.value = !form.value.unitId;
  if (unitMissing.value || badDocument.value) return;
  try {
    await api(
      current
        ? `/api/residents/${current.id}`
        : `/api/condos/${props.condoId}/residents`,
      { method: current ? "PUT" : "POST", body: form.value },
    );
    toast(t("residentSaved"));
    emit("saved");
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal
    :title="resident ? t('editResident') : t('newResident')"
    @close="emit('close')"
  >
    <form class="form" @submit.prevent="run">
      <label
        >{{ t("residentName") }}<input v-model="form.name" required
      /></label>
      <div class="form-row">
        <div class="field">
          <span>{{ t("unit") }}</span>
          <UnitPicker
            v-model="form.unitId"
            :condo-id="condoId"
            :units="units"
            @created="emit('unitCreated')"
          />
          <span
            v-if="unitMissing && !form.unitId"
            class="field-error"
            role="alert"
            >{{ t("chooseUnit") }}</span
          >
        </div>
        <div class="field">
          <span>{{ t("role") }}</span>
          <Picker
            v-model="form.role"
            :label="t('role')"
            :options="[
              { value: 'owner', label: t('owner') },
              { value: 'tenant', label: t('tenant') },
            ]"
          />
        </div>
      </div>
      <div class="form-row">
        <label>
          {{ t("phone") }}
          <MaskInput
            v-model="form.phone"
            :mask="maskPhone"
            type="tel"
            inputmode="tel"
          />
        </label>
        <label
          >{{ t("email") }}<input v-model="form.email" type="email"
        /></label>
      </div>
      <Disclosure
        :title="t('photoAndDocument')"
        :start-open="Boolean(resident?.photo || resident?.document)"
      >
        <div class="form">
          <label>
            {{ t("photo") }}
            <PhotoField v-model="form.photo" :name="form.name" round />
          </label>
          <label>
            {{ t("personDocument") }}
            <MaskInput
              v-model="form.document"
              :mask="maskTaxId"
              :aria-invalid="badDocument ? 'true' : undefined"
            />
          </label>
        </div>
      </Disclosure>
      <p v-if="badDocument" class="field-error" role="alert">
        {{ t("invalidDocument") }}
      </p>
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
