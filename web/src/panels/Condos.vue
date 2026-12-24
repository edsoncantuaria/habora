<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { api } from "../api";
import ConfirmModal from "../components/ConfirmModal.vue";
import LoadState from "../components/LoadState.vue";
import Tabs from "../components/Tabs.vue";
import { t } from "../i18n";
import { useResource } from "../lib/resource";
import { fetchUnits } from "../lib/units";
import { vTip } from "../tooltip";
import type { Condo, Resident, Unit } from "../types";
import { START_KEY, bpToPct, fail, initials, ppmToPct, toast } from "../ui";
import Residents from "./Residents.vue";
import CondoModal from "./condos/CondoModal.vue";
import UnitsTab from "./condos/UnitsTab.vue";

const props = defineProps<{ condos: Condo[]; selectedId: string }>();
const emit = defineEmits<{ changed: []; select: [string]; plans: [] }>();
const units = ref<Unit[]>([]);
const residents = ref<Resident[]>([]);
const detailTab = ref("units");
const editing = ref<{ condo: Condo | null; name?: string } | null>(null);
const removing = ref(false);

const selected = computed(
  () => props.condos.find((c) => c.id === props.selectedId) ?? null,
);
const fractionSum = computed(() =>
  units.value.reduce((acc, u) => acc + u.fractionPpm, 0),
);

const { loading, ready, error, reload } = useResource(
  async () =>
    props.selectedId
      ? fetchUnits(props.selectedId)
      : { units: [], residents: [] },
  (data) => {
    units.value = data.units;
    residents.value = data.residents;
  },
);
watch(
  () => props.selectedId,
  () => {
    ready.value = false;
    void reload();
  },
);
onMounted(() => {
  const starter = sessionStorage.getItem(START_KEY);
  if (starter === null) return;
  sessionStorage.removeItem(START_KEY);
  editing.value = { condo: null, name: starter };
});

function onSaved(id: string) {
  if (!editing.value?.condo) emit("select", id);
  emit("changed");
}
function onDetailChanged() {
  emit("changed");
  void reload();
}
async function remove() {
  try {
    await api(`/api/condos/${props.selectedId}`, { method: "DELETE" });
    toast(t("condoRemoved"));
    emit("select", "");
    emit("changed");
  } catch (err) {
    fail(err);
  }
}
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabCondos") }}</h1>
      <span class="spacer" />
      <button
        type="button"
        class="btn primary"
        @click="editing = { condo: null }"
      >
        {{ t("newCondo") }}
      </button>
    </div>
    <div v-if="condos.length === 0" class="panel empty">
      <p>{{ t("noCondoYet") }}</p>
      <p class="empty-cta">
        <button
          type="button"
          class="btn primary"
          @click="editing = { condo: null }"
        >
          {{ t("newCondo") }}
        </button>
      </p>
    </div>
    <div v-else class="split">
      <div class="panel">
        <button
          v-for="condo in condos"
          :key="condo.id"
          type="button"
          class="list-item"
          :class="{ selected: condo.id === selectedId }"
          :aria-current="condo.id === selectedId ? 'true' : undefined"
          @click="emit('select', condo.id)"
        >
          <span class="thumb">
            <img v-if="condo.photo" :src="condo.photo" :alt="condo.name" />
            <span v-else>{{ initials(condo.name) }}</span>
          </span>
          <span>
            <span class="cell-main">{{ condo.name }}</span><br />
            <span class="cell-sub"
              >{{ condo.units ?? 0 }} {{ t("units") }}</span
            >
          </span>
        </button>
      </div>

      <div v-if="selected" class="stack">
        <div class="panel panel-pad">
          <img
            v-if="selected.photo"
            class="detail-photo"
            :src="selected.photo"
            :alt="selected.name"
          />
          <div class="section-title detail-title">
            <h2>{{ selected.name }}</h2>
            <span class="spacer" />
            <button
              type="button"
              class="btn ghost small"
              @click="editing = { condo: selected }"
            >
              {{ t("editCondo") }}
            </button>
            <button
              type="button"
              class="btn link danger"
              @click="removing = true"
            >
              {{ t("delete") }}
            </button>
          </div>
          <dl class="kv">
            <dt>{{ t("address") }}</dt>
            <dd>{{ selected.address || "—" }}</dd>
            <dt>{{ t("document") }}</dt>
            <dd>{{ selected.document || "—" }}</dd>
            <dt>{{ t("dueDay") }}</dt>
            <dd>{{ selected.dueDay }}</dd>
            <dt>{{ t("finePct") }} / {{ t("interestPct") }}</dt>
            <dd>
              {{ bpToPct(selected.fineBp) }}% /
              {{ bpToPct(selected.interestBp) }}%
            </dd>
            <dt>{{ t("fractionSum") }}</dt>
            <dd v-if="ready && fractionSum !== 1000000">
              <button
                type="button"
                class="exception-chip"
                v-tip:top="t('fractionSumOff')"
                @click="detailTab = 'units'"
              >
                <span class="dot error" />{{ t("fractionSum") }} ·
                {{ ppmToPct(fractionSum) }}%
              </button>
            </dd>
            <dd v-else>{{ ready ? `${ppmToPct(fractionSum)}%` : "—" }}</dd>
          </dl>
        </div>

        <div>
          <Tabs
            v-model="detailTab"
            :label="selected.name"
            :items="[
              { value: 'units', label: t('units') },
              { value: 'residents', label: t('residents') },
            ]"
          />
          <LoadState
            :ready="ready"
            :loading="loading"
            :error="error"
            @retry="reload"
          >
            <UnitsTab
              v-if="detailTab === 'units'"
              :key="selected.id"
              :condo-id="selected.id"
              :units="units"
              :residents="residents"
              @changed="onDetailChanged"
            />
            <Residents
              v-else
              :key="selected.id"
              :condo-id="selected.id"
              :units="units"
              :residents="residents"
              @changed="onDetailChanged"
            />
          </LoadState>
        </div>
      </div>
    </div>

    <CondoModal
      v-if="editing"
      :condo="editing.condo"
      :initial-name="editing.name"
      @close="editing = null"
      @saved="onSaved"
      @plans="emit('plans')"
    />
    <ConfirmModal
      v-if="removing && selected"
      :title="t('delete')"
      :message="`${selected.name}: ${t('confirmDeleteCondo')}`"
      :confirm-label="t('delete')"
      :run="remove"
      danger
      @close="removing = false"
    />
  </div>
</template>
