<script setup lang="ts">
import { guarded } from "../guard";
import { onMounted, ref, watch } from "vue";
import { api } from "../api";
import Modal from "../components/Modal.vue";
import PhotoField from "../components/PhotoField.vue";
import Picker from "../components/Picker.vue";
import { t } from "../i18n";
import type { Unit } from "../types";
import { dateTime, fail, initials } from "../ui";

interface Ticket {
  id: string;
  unitId: string | null;
  unitLabel: string | null;
  block: string | null;
  title: string;
  description: string;
  photo: string;
  status: string;
  priority: string;
  createdAt: string;
}
const props = defineProps<{ condoId: string }>();
const tickets = ref<Ticket[]>([]);
const units = ref<Unit[]>([]);
const modal = ref(false);
const cancelling = ref<Ticket | null>(null);
const form = ref({
  title: "",
  description: "",
  photo: "",
  unitId: "",
  priority: "normal",
});

async function load() {
  if (!props.condoId) return;
  try {
    const data = await api<{ tickets: Ticket[] }>(
      `/api/condos/${props.condoId}/tickets`,
    );
    tickets.value = data.tickets;
    const detail = await api<{ units: Unit[] }>(
      `/api/condos/${props.condoId}/units`,
    );
    units.value = detail.units;
  } catch (err) {
    fail(err);
  }
}
watch(() => props.condoId, load);
onMounted(load);

async function create() {
  try {
    await api(`/api/condos/${props.condoId}/tickets`, {
      method: "POST",
      body: { ...form.value, unitId: form.value.unitId || null },
    });
    modal.value = false;
    form.value = {
      title: "",
      description: "",
      photo: "",
      unitId: "",
      priority: "normal",
    };
    await load();
  } catch (err) {
    fail(err);
  }
}
async function setStatus(ticket: Ticket, status: string) {
  try {
    await api(`/api/tickets/${ticket.id}/status`, {
      method: "POST",
      body: { status },
    });
    await load();
  } catch (err) {
    fail(err);
  }
}
async function confirmCancel() {
  if (!cancelling.value) return;
  await setStatus(cancelling.value, "cancelled");
  cancelling.value = null;
}
function statusChip(status: string): { label: string; cls: string } {
  if (status === "cancelled") return { label: t("cancelled"), cls: "muted" };
  if (status === "resolved") return { label: t("resolved"), cls: "ok" };
  if (status === "in_progress")
    return { label: t("inProgress"), cls: "accent" };
  return { label: t("open"), cls: "warn" };
}
const { busy: createBusy, run: createRun } = guarded(create);
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabTickets") }}</h1>
      <span class="spacer" />
      <button type="button" class="btn primary" @click="modal = true">
        {{ t("newTicket") }}
      </button>
    </div>
    <div v-if="tickets.length === 0" class="panel empty">
      {{ t("emptyTickets") }}
    </div>
    <div v-else class="panel table-wrap">
      <table>
        <thead>
          <tr>
            <th>{{ t("ticketTitle") }}</th>
            <th>{{ t("unit") }}</th>
            <th>{{ t("priority") }}</th>
            <th>{{ t("status") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ticket in tickets" :key="ticket.id">
            <td>
              <span class="row">
                <span class="thumb" style="width: 40px; height: 40px">
                  <img
                    v-if="ticket.photo"
                    :src="ticket.photo"
                    :alt="ticket.title"
                  />
                  <span v-else>{{ initials(ticket.title) }}</span>
                </span>
                <span>
                  <span class="cell-main">{{ ticket.title }}</span><br />
                  <span class="cell-sub">{{ dateTime(ticket.createdAt) }}</span>
                  <span v-if="ticket.description" class="cell-sub">
                    · {{ ticket.description }}</span
                  >
                </span>
              </span>
            </td>
            <td>
              {{
                ticket.unitLabel
                  ? `${ticket.block ? ticket.block + " · " : ""}${ticket.unitLabel}`
                  : t("commonArea")
              }}
            </td>
            <td>{{ t(ticket.priority) }}</td>
            <td>
              <span class="chip" :class="statusChip(ticket.status).cls">
                <span class="dot" />{{ statusChip(ticket.status).label }}
              </span>
            </td>
            <td class="num">
              <button
                v-if="ticket.status === 'open'"
                type="button"
                class="btn link"
                @click="setStatus(ticket, 'in_progress')"
              >
                {{ t("startTicket") }}
              </button>
              <button
                v-if="
                  ticket.status === 'open' || ticket.status === 'in_progress'
                "
                type="button"
                class="btn link"
                @click="setStatus(ticket, 'resolved')"
              >
                {{ t("resolveTicket") }}
              </button>
              <button
                v-if="
                  ticket.status === 'open' || ticket.status === 'in_progress'
                "
                type="button"
                class="btn link danger"
                @click="cancelling = ticket"
              >
                {{ t("cancelTicket") }}
              </button>
              <button
                v-if="
                  ticket.status === 'resolved' || ticket.status === 'cancelled'
                "
                type="button"
                class="btn link"
                @click="setStatus(ticket, 'open')"
              >
                {{ t("reopenTicket") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Modal
      v-if="cancelling"
      :title="t('cancelTicket')"
      @close="cancelling = null"
    >
      <p>{{ t("confirmCancelTicket") }}</p>
      <div class="form-actions" style="margin-top: 16px">
        <button type="button" class="btn ghost" @click="cancelling = null">
          {{ t("close") }}
        </button>
        <button type="button" class="btn primary" @click="confirmCancel">
          {{ t("cancelTicket") }}
        </button>
      </div>
    </Modal>

    <Modal v-if="modal" :title="t('newTicket')" @close="modal = false">
      <form class="form" @submit.prevent="createRun">
        <label
          >{{ t("photo") }}<PhotoField v-model="form.photo" :name="form.title"
        /></label>
        <label
          >{{ t("ticketTitle") }}<input v-model="form.title" required
        /></label>
        <label
          >{{ t("description")
          }}<textarea v-model="form.description" rows="3" />
        </label>
        <div class="form-row">
          <label>
            {{ t("unit") }}
            <Picker
              v-model="form.unitId"
              :label="t('unit')"
              :options="[
                { value: '', label: t('commonArea') },
                ...units.map((u) => ({
                  value: u.id,
                  label: `${u.block ? u.block + ' · ' : ''}${u.label}`,
                })),
              ]"
            />
          </label>
          <label>
            {{ t("priority") }}
            <Picker
              v-model="form.priority"
              :label="t('priority')"
              :options="[
                { value: 'low', label: t('low') },
                { value: 'normal', label: t('normal') },
                { value: 'high', label: t('high') },
              ]"
            />
          </label>
        </div>
        <div class="form-actions">
          <button type="button" class="btn ghost" @click="modal = false">
            {{ t("cancel") }}
          </button>
          <button type="submit" class="btn primary" :disabled="createBusy">
            {{ t("save") }}
          </button>
        </div>
      </form>
    </Modal>
  </div>
</template>
