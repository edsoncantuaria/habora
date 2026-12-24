<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api";
import MaskInput from "../../components/MaskInput.vue";
import Modal from "../../components/Modal.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { isBrDate, maskDate } from "../../lib/masks";
import { brToIso, fail, isoToBr, toast, todayBr } from "../../ui";
import type { Assembly } from "./types";

const props = defineProps<{ condoId: string; assembly?: Assembly | null }>();
const emit = defineEmits<{ close: []; saved: [] }>();
const current = props.assembly;
const form = ref({
  title: current?.title ?? "",
  heldOn: current ? isoToBr(current.heldOn) : todayBr(),
  location: current?.location ?? "",
  items: current?.items.map((i) => i.title).join("\n") ?? "",
});
const badDate = computed(() => !isBrDate(form.value.heldOn));

async function save() {
  if (badDate.value) return;
  try {
    await api(
      current
        ? `/api/assemblies/${current.id}`
        : `/api/condos/${props.condoId}/assemblies`,
      {
        method: current ? "PUT" : "POST",
        body: {
          title: form.value.title,
          heldOn: brToIso(form.value.heldOn),
          location: form.value.location,
          items: form.value.items.split("\n"),
        },
      },
    );
    toast(t("assemblySaved"));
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
    :title="assembly ? t('rescheduleAssembly') : t('newAssembly')"
    @close="emit('close')"
  >
    <form class="form" @submit.prevent="run">
      <label
        >{{ t("assemblyTitle") }}<input v-model="form.title" required
      /></label>
      <div class="form-row">
        <label>
          {{ t("assemblyDate") }}
          <MaskInput
            v-model="form.heldOn"
            :mask="maskDate"
            inputmode="numeric"
            required
            :aria-invalid="badDate ? 'true' : undefined"
          />
          <span v-if="badDate" class="field-error" role="alert">{{
            t("invalidDate")
          }}</span>
        </label>
        <label>{{ t("location") }}<input v-model="form.location" /></label>
      </div>
      <label
        >{{ t("agendaItems")
        }}<textarea v-model="form.items" rows="4" required />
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
