<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import PhotoField from "../../components/PhotoField.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isValidTaxId, maskPhone, maskTaxId } from "../../lib/masks";
import type { Company } from "../../types";
import { fail, toast } from "../../ui";

const props = defineProps<{ company: Company }>();
const emit = defineEmits<{ close: []; saved: [] }>();
const form = ref({
  name: props.company.name,
  logo: props.company.logo,
  document: props.company.document,
  phone: maskPhone(props.company.phone),
  address: props.company.address,
});
const badDocument = computed(
  () =>
    form.value.document !== props.company.document &&
    !isValidTaxId(form.value.document),
);

async function save() {
  if (badDocument.value) return;
  try {
    await api("/api/company", { method: "PUT", body: form.value });
    toast(t("companySaved"));
    emit("saved");
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="t('editCompany')" @close="emit('close')">
    <form class="form" @submit.prevent="run">
      <label>
        {{ t("logo") }}
        <PhotoField v-model="form.logo" :name="form.name" />
      </label>
      <label
        >{{ t("companyName") }}<input v-model="form.name" required
      /></label>
      <div class="form-row">
        <label>
          {{ t("document") }}
          <MaskInput
            v-model="form.document"
            :mask="maskTaxId"
            :aria-invalid="badDocument ? 'true' : undefined"
          />
        </label>
        <label>
          {{ t("phone") }}
          <MaskInput
            v-model="form.phone"
            :mask="maskPhone"
            type="tel"
            inputmode="tel"
          />
        </label>
      </div>
      <p v-if="badDocument" class="field-error" role="alert">
        {{ t("invalidDocument") }}
      </p>
      <label>{{ t("address") }}<input v-model="form.address" /></label>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy">
          {{ t("saveCompany") }}
        </button>
      </div>
    </form>
  </Modal>
</template>
