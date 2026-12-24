<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../api";
import ConfirmModal from "../components/ConfirmModal.vue";
import LoadState from "../components/LoadState.vue";
import Picker from "../components/Picker.vue";
import { guarded } from "../guard";
import { t } from "../i18n";
import { useResource } from "../lib/resource";
import { fetchUnits, unitName } from "../lib/units";
import type { Resident, Unit } from "../types";
import { dateTime, fail, initials, toast } from "../ui";
import TicketModal from "./tickets/TicketModal.vue";
import type { Ticket } from "./tickets/types";

const props = defineProps<{ condoId: string; startFilter?: string }>();
const tickets = ref<Ticket[]>([]);
const units = ref<Unit[]>([]);
const residents = ref<Resident[]>([]);
const editing = ref<{ ticket: Ticket | null } | null>(null);
const cancelling = ref<Ticket | null>(null);
const search = ref("");
const filter = ref(props.startFilter === "active" ? "active" : "all");

const { loading, ready, error, reload } = useResource(
  () =>
    Promise.all([
      api<{ tickets: Ticket[] }>(`/api/condos/${props.condoId}/tickets`),
      fetchUnits(props.condoId),
    ]),
  ([data, detail]) => {
    tickets.value = data.tickets;
    units.value = detail.units;
    residents.value = detail.residents;
  },
);
const isActive = (ticket: Ticket) =>
  ticket.status === "open" || ticket.status === "in_progress";
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  return tickets.value.filter((tk) => {
    if (filter.value === "active" && !isActive(tk)) return false;
    if (!["all", "active"].includes(filter.value) && tk.status !== filter.value)
      return false;
    return `${tk.title} ${tk.description} ${tk.block ?? ""} ${tk.unitLabel ?? ""}`
      .toLowerCase()
      .includes(term);
  });
});

const { busy, run: setStatus } = guarded(
  async (ticket: Ticket, status: string) => {
    try {
      await api(`/api/tickets/${ticket.id}/status`, {
        method: "POST",
        body: { status },
      });
      toast(t("ticketUpdated"));
      await reload();
    } catch (err) {
      fail(err);
    }
  },
);
async function confirmCancel() {
  if (cancelling.value) await setStatus(cancelling.value, "cancelled");
}
function statusChip(status: string): { label: string; cls: string } {
  if (status === "cancelled") return { label: t("cancelled"), cls: "muted" };
  if (status === "resolved") return { label: t("resolved"), cls: "ok" };
  if (status === "in_progress")
    return { label: t("inProgress"), cls: "accent" };
  return { label: t("open"), cls: "warn" };
}
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabTickets") }}</h1>
      <span class="spacer" />
      <button
        type="button"
        class="btn primary"
        @click="editing = { ticket: null }"
      >
        {{ t("newTicket") }}
      </button>
    </div>
    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <div v-if="tickets.length === 0" class="panel empty">
        <p>{{ t("emptyTickets") }}</p>
        <p class="empty-cta">
          <button
            type="button"
            class="btn primary"
            @click="editing = { ticket: null }"
          >
            {{ t("newTicket") }}
          </button>
        </p>
      </div>
      <template v-else>
        <div class="toolbar">
          <input
            v-model="search"
            class="search-input"
            :placeholder="t('search')"
            :aria-label="t('search')"
          />
          <div class="filter-picker">
            <Picker
              v-model="filter"
              :label="t('status')"
              :options="[
                { value: 'all', label: t('allStatuses') },
                { value: 'active', label: t('activeTickets') },
                { value: 'resolved', label: t('resolved') },
                { value: 'cancelled', label: t('cancelled') },
              ]"
            />
          </div>
        </div>
        <div v-if="filtered.length === 0" class="panel empty">
          {{ t("noResults") }}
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
              <tr v-for="ticket in filtered" :key="ticket.id">
                <td>
                  <span class="row">
                    <span class="thumb medium">
                      <img
                        v-if="ticket.photo"
                        :src="ticket.photo"
                        :alt="ticket.title"
                      />
                      <span v-else>{{ initials(ticket.title) }}</span>
                    </span>
                    <span>
                      <span class="cell-main">{{ ticket.title }}</span><br />
                      <span class="cell-sub">{{
                        dateTime(ticket.createdAt)
                      }}</span>
                      <span v-if="ticket.description" class="cell-sub">
                        · {{ ticket.description }}</span
                      >
                    </span>
                  </span>
                </td>
                <td>
                  {{
                    ticket.unitLabel
                      ? unitName({
                          block: ticket.block,
                          label: ticket.unitLabel,
                        })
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
                  <template v-if="isActive(ticket)">
                    <button
                      v-if="ticket.status === 'open'"
                      type="button"
                      class="btn link"
                      :disabled="busy"
                      @click="setStatus(ticket, 'in_progress')"
                    >
                      {{ t("startTicket") }}
                    </button>
                    <button
                      type="button"
                      class="btn link"
                      :disabled="busy"
                      @click="setStatus(ticket, 'resolved')"
                    >
                      {{ t("resolveTicket") }}
                    </button>
                    <button
                      type="button"
                      class="btn link"
                      @click="editing = { ticket }"
                    >
                      {{ t("edit") }}
                    </button>
                    <button
                      type="button"
                      class="btn link danger"
                      @click="cancelling = ticket"
                    >
                      {{ t("cancelTicket") }}
                    </button>
                  </template>
                  <button
                    v-else
                    type="button"
                    class="btn link"
                    :disabled="busy"
                    @click="setStatus(ticket, 'open')"
                  >
                    {{ t("reopenTicket") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </LoadState>

    <ConfirmModal
      v-if="cancelling"
      :title="t('cancelTicket')"
      :message="t('confirmCancelTicket')"
      :confirm-label="t('cancelTicket')"
      :run="confirmCancel"
      danger
      @close="cancelling = null"
    />
    <TicketModal
      v-if="editing"
      :condo-id="condoId"
      :units="units"
      :residents="residents"
      :ticket="editing.ticket"
      @close="editing = null"
      @saved="reload"
      @unit-created="reload"
    />
  </div>
</template>
