<script setup lang="ts">
import { ref } from "vue";
import { api } from "../../api";
import Modal from "../../components/Modal.vue";
import PhotoField from "../../components/PhotoField.vue";
import Picker from "../../components/Picker.vue";
import UnitPicker from "../../components/UnitPicker.vue";
import { guarded } from "../../guard";
import { t } from "../../i18n";
import type { Resident, Unit } from "../../types";
import { fail, toast } from "../../ui";
import type { Ticket } from "./types";

const props = defineProps<{
  condoId: string;
  units: Unit[];
  residents: Resident[];
  ticket?: Ticket | null;
}>();
const emit = defineEmits<{ close: []; saved: []; unitCreated: [] }>();
const form = ref({
  title: props.ticket?.title ?? "",
  description: props.ticket?.description ?? "",
  photo: props.ticket?.photo ?? "",
  unitId: props.ticket?.unitId ?? "",
  priority: props.ticket?.priority ?? "normal",
});

async function save() {
  try {
    await api(
      props.ticket
        ? `/api/tickets/${props.ticket.id}`
        : `/api/condos/${props.condoId}/tickets`,
      {
        method: props.ticket ? "PUT" : "POST",
        body: { ...form.value, unitId: form.value.unitId || null },
      },
    );
    toast(t("ticketSaved"));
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
    :title="ticket ? t('editTicket') : t('newTicket')"
    @close="emit('close')"
  >
    <form class="form" @submit.prevent="run">
      <label
        >{{ t("ticketTitle") }}<input v-model="form.title" required
      /></label>
      <label
        >{{ t("description") }}<textarea v-model="form.description" rows="3" />
      </label>
      <div class="form-row">
        <div class="field">
          <span>{{ t("unit") }}</span>
          <UnitPicker
            v-model="form.unitId"
            :condo-id="condoId"
            :units="units"
            :residents="residents"
            :none-label="t('commonArea')"
            @created="emit('unitCreated')"
          />
        </div>
        <div class="field">
          <span>{{ t("priority") }}</span>
          <Picker
            v-model="form.priority"
            :label="t('priority')"
            :options="[
              { value: 'low', label: t('low') },
              { value: 'normal', label: t('normal') },
              { value: 'high', label: t('high') },
            ]"
          />
        </div>
      </div>
      <label
        >{{ t("photo") }}<PhotoField v-model="form.photo" :name="form.title"
      /></label>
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
