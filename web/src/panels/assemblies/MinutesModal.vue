<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../api";
import Modal from "../../components/Modal.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import { fail, toast } from "../../ui";
import type { Assembly } from "./types";

const props = defineProps<{ assembly: Assembly; print?: boolean }>();
const emit = defineEmits<{ close: []; saved: [] }>();
const draft = ref(props.assembly.minutes);
const printNow = () => window.print();

async function save() {
  try {
    await api(`/api/assemblies/${props.assembly.id}/minutes`, {
      method: "PUT",
      body: { minutes: draft.value },
    });
    toast(t("minutesSaved"));
    emit("saved");
    emit("close");
  } catch (err) {
    fail(err);
  }
}
const { busy, run } = guarded(save);
</script>
<template>
  <Modal :title="t('minutes')" @close="emit('close')">
    <div v-if="print" class="form">
      <p class="minutes printable">{{ assembly.minutes }}</p>
      <div class="form-actions no-print">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("close") }}
        </button>
        <button type="button" class="btn primary" @click="printNow">
          {{ t("print") }}
        </button>
      </div>
    </div>
    <form v-else class="form" @submit.prevent="run">
      <label>
        {{ t("minutes") }}
        <textarea v-model="draft" rows="12" />
      </label>
      <div class="form-actions">
        <button type="button" class="btn ghost" @click="emit('close')">
          {{ t("cancel") }}
        </button>
        <button type="submit" class="btn primary" :disabled="busy">
          {{ t("saveMinutes") }}
        </button>
      </div>
    </form>
  </Modal>
</template>
