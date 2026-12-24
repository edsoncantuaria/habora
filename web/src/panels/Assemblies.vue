<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../api";
import ConfirmModal from "../components/ConfirmModal.vue";
import LoadState from "../components/LoadState.vue";
import Picker from "../components/Picker.vue";
import { guarded } from "../guard";
import { t } from "../i18n";
import { useResource } from "../lib/resource";
import { fetchUnits } from "../lib/units";
import type { Unit } from "../types";
import { fail, isoToBr, toast } from "../ui";
import AgendaItem from "./assemblies/AgendaItem.vue";
import AssemblyModal from "./assemblies/AssemblyModal.vue";
import MinutesModal from "./assemblies/MinutesModal.vue";
import type { Assembly, AssemblyItem } from "./assemblies/types";

const props = defineProps<{ condoId: string }>();
const assemblies = ref<Assembly[]>([]);
const units = ref<Unit[]>([]);
const editing = ref<{ assembly: Assembly | null } | null>(null);
const confirming = ref<{ assembly: Assembly; kind: string } | null>(null);
const minutes = ref<{ assembly: Assembly; print: boolean } | null>(null);
const voteUnit = ref<Record<string, string>>({});
const filter = ref("all");

const { loading, ready, error, reload } = useResource(
  () =>
    Promise.all([
      api<{ assemblies: Assembly[] }>(
        `/api/condos/${props.condoId}/assemblies`,
      ),
      fetchUnits(props.condoId),
    ]),
  ([data, detail]) => {
    assemblies.value = data.assemblies;
    units.value = detail.units;
  },
);
const filtered = computed(() =>
  assemblies.value.filter(
    (a) => filter.value === "all" || a.status === filter.value,
  ),
);
const unitFor = (item: AssemblyItem) =>
  voteUnit.value[item.id] ?? units.value[0]?.id ?? "";

const { busy, run: send } = guarded(
  async (path: string, body: object | undefined, message: string) => {
    try {
      await api(path, { method: "POST", body });
      toast(message);
      await reload();
    } catch (err) {
      fail(err);
    }
  },
);
const setStatus = (assembly: Assembly, status: string, message: string) =>
  send(`/api/assemblies/${assembly.id}/status`, { status }, message);
const vote = (assembly: Assembly, item: AssemblyItem, choice: string) =>
  send(
    `/api/assemblies/${assembly.id}/items/${item.id}/vote`,
    { unitId: unitFor(item), choice },
    t("voteSaved"),
  );
async function confirm() {
  const target = confirming.value;
  if (!target) return;
  if (target.kind === "cancel")
    await setStatus(target.assembly, "cancelled", t("assemblyCancelled"));
  else
    await send(
      `/api/assemblies/${target.assembly.id}/minutes/generate`,
      undefined,
      t("minutesGenerated"),
    );
}
function statusChip(status: string): { label: string; cls: string } {
  if (status === "open") return { label: t("assemblyOpen"), cls: "accent" };
  if (status === "closed") return { label: t("closed"), cls: "ok" };
  if (status === "cancelled") return { label: t("cancelled"), cls: "muted" };
  return { label: t("scheduled"), cls: "warn" };
}
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabAssemblies") }}</h1>
      <span class="spacer" />
      <button
        type="button"
        class="btn primary"
        @click="editing = { assembly: null }"
      >
        {{ t("newAssembly") }}
      </button>
    </div>
    <LoadState :ready="ready" :loading="loading" :error="error" @retry="reload">
      <div v-if="assemblies.length === 0" class="panel empty">
        <p>{{ t("emptyAssemblies") }}</p>
        <p class="empty-cta">
          <button
            type="button"
            class="btn primary"
            @click="editing = { assembly: null }"
          >
            {{ t("newAssembly") }}
          </button>
        </p>
      </div>
      <div v-else class="stack">
        <div v-if="assemblies.length > 1" class="filter-picker">
          <Picker
            v-model="filter"
            :label="t('status')"
            :options="[
              { value: 'all', label: t('allStatuses') },
              { value: 'scheduled', label: t('scheduled') },
              { value: 'open', label: t('assemblyOpen') },
              { value: 'closed', label: t('closed') },
              { value: 'cancelled', label: t('cancelled') },
            ]"
          />
        </div>
        <div v-if="filtered.length === 0" class="panel empty">
          {{ t("noResults") }}
        </div>
        <div
          v-for="assembly in filtered"
          :key="assembly.id"
          class="panel panel-pad"
        >
          <div class="section-title wrap">
            <div>
              <h2>{{ assembly.title }}</h2>
              <p class="hint">
                {{ isoToBr(assembly.heldOn) }}
                <span v-if="assembly.location">· {{ assembly.location }}</span>
              </p>
            </div>
            <span class="spacer" />
            <span class="chip" :class="statusChip(assembly.status).cls">
              <span class="dot" />{{ statusChip(assembly.status).label }}
            </span>
            <template v-if="assembly.status === 'scheduled'">
              <button
                type="button"
                class="btn ghost small"
                :disabled="busy"
                @click="setStatus(assembly, 'open', t('votingOpened'))"
              >
                {{ t("openVoting") }}
              </button>
              <button
                type="button"
                class="btn link"
                @click="editing = { assembly }"
              >
                {{ t("reschedule") }}
              </button>
              <button
                type="button"
                class="btn link danger"
                @click="confirming = { assembly, kind: 'cancel' }"
              >
                {{ t("cancelAssembly") }}
              </button>
            </template>
            <button
              v-if="assembly.status === 'open'"
              type="button"
              class="btn ghost small"
              @click="confirming = { assembly, kind: 'minutes' }"
            >
              {{ t("generateMinutes") }}
            </button>
          </div>

          <AgendaItem
            v-for="(item, index) in assembly.items"
            :key="item.id"
            :item="item"
            :position="index + 1"
            :voting="assembly.status === 'open'"
            :condo-id="condoId"
            :units="units"
            :unit-id="unitFor(item)"
            :busy="busy"
            @unit="(v) => (voteUnit[item.id] = v)"
            @vote="(choice) => vote(assembly, item, choice)"
            @unit-created="reload"
          />

          <div
            v-if="assembly.minutes || assembly.status === 'closed'"
            class="minutes-block"
          >
            <div class="section-title">
              <h3>{{ t("minutes") }}</h3>
              <span class="spacer" />
              <button
                type="button"
                class="btn ghost small"
                @click="minutes = { assembly, print: false }"
              >
                {{ t("editMinutes") }}
              </button>
              <button
                v-if="assembly.minutes"
                type="button"
                class="btn ghost small"
                @click="minutes = { assembly, print: true }"
              >
                {{ t("print") }}
              </button>
            </div>
            <p v-if="assembly.minutes" class="minutes">
              {{ assembly.minutes }}
            </p>
          </div>
        </div>
      </div>
    </LoadState>

    <ConfirmModal
      v-if="confirming"
      :title="
        confirming.kind === 'cancel'
          ? t('cancelAssembly')
          : t('generateMinutes')
      "
      :message="
        confirming.kind === 'cancel'
          ? t('confirmCancelAssembly')
          : t('confirmGenerateMinutes')
      "
      :confirm-label="
        confirming.kind === 'cancel'
          ? t('cancelAssembly')
          : t('generateMinutes')
      "
      :danger="confirming.kind === 'cancel'"
      :run="confirm"
      @close="confirming = null"
    />
    <AssemblyModal
      v-if="editing"
      :condo-id="condoId"
      :assembly="editing.assembly"
      @close="editing = null"
      @saved="reload"
    />
    <MinutesModal
      v-if="minutes"
      :assembly="minutes.assembly"
      :print="minutes.print"
      @close="minutes = null"
      @saved="reload"
    />
  </div>
</template>
