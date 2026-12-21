<script setup lang="ts">
import { guarded } from "../guard";
import { onMounted, ref, watch } from "vue";
import { api } from "../api";
import Modal from "../components/Modal.vue";
import Picker from "../components/Picker.vue";
import { t } from "../i18n";
import type { Unit } from "../types";
import { brToIso, fail, isoToBr, ppmToPct, todayBr } from "../ui";

interface AssemblyItem {
  id: string;
  title: string;
  votes: { unitId: string; choice: string }[];
  tally: {
    yes: number;
    no: number;
    abstain: number;
    yesPpm: number;
    noPpm: number;
    abstainPpm: number;
  };
}
interface Assembly {
  id: string;
  title: string;
  heldOn: string;
  location: string;
  status: string;
  minutes: string;
  items: AssemblyItem[];
}
const props = defineProps<{ condoId: string }>();
const assemblies = ref<Assembly[]>([]);
const units = ref<Unit[]>([]);
const modal = ref(false);
const editing = ref<Assembly | null>(null);
const cancelling = ref<Assembly | null>(null);
const form = ref({ title: "", heldOn: todayBr(), location: "", items: "" });
const voteUnit = ref<Record<string, string>>({});
const minutesDraft = ref<Record<string, string>>({});

async function load() {
  if (!props.condoId) return;
  try {
    const data = await api<{ assemblies: Assembly[] }>(
      `/api/condos/${props.condoId}/assemblies`,
    );
    assemblies.value = data.assemblies;
    for (const assembly of assemblies.value)
      minutesDraft.value[assembly.id] = assembly.minutes;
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

function openNew() {
  editing.value = null;
  form.value = { title: "", heldOn: todayBr(), location: "", items: "" };
  modal.value = true;
}
function openReschedule(assembly: Assembly) {
  editing.value = assembly;
  form.value = {
    title: assembly.title,
    heldOn: isoToBr(assembly.heldOn),
    location: assembly.location,
    items: "",
  };
  modal.value = true;
}
async function confirmCancel() {
  if (!cancelling.value) return;
  await setStatus(cancelling.value, "cancelled");
  cancelling.value = null;
}
async function create() {
  try {
    if (editing.value) {
      await api(`/api/assemblies/${editing.value.id}`, {
        method: "PUT",
        body: {
          title: form.value.title,
          heldOn: brToIso(form.value.heldOn),
          location: form.value.location,
        },
      });
    } else {
      await api(`/api/condos/${props.condoId}/assemblies`, {
        method: "POST",
        body: {
          title: form.value.title,
          heldOn: brToIso(form.value.heldOn),
          location: form.value.location,
          items: form.value.items.split("\n"),
        },
      });
    }
    modal.value = false;
    form.value = { title: "", heldOn: todayBr(), location: "", items: "" };
    await load();
  } catch (err) {
    fail(err);
  }
}
async function setStatus(assembly: Assembly, status: string) {
  try {
    await api(`/api/assemblies/${assembly.id}/status`, {
      method: "POST",
      body: { status },
    });
    await load();
  } catch (err) {
    fail(err);
  }
}
async function vote(assembly: Assembly, item: AssemblyItem, choice: string) {
  const unitId = voteUnit.value[item.id] ?? units.value[0]?.id;
  if (!unitId) return;
  try {
    await api(`/api/assemblies/${assembly.id}/items/${item.id}/vote`, {
      method: "POST",
      body: { unitId, choice },
    });
    await load();
  } catch (err) {
    fail(err);
  }
}
function currentVote(item: AssemblyItem): string {
  const unitId = voteUnit.value[item.id] ?? units.value[0]?.id;
  return item.votes.find((v) => v.unitId === unitId)?.choice ?? "";
}
async function generateMinutes(assembly: Assembly) {
  try {
    await api(`/api/assemblies/${assembly.id}/minutes/generate`, {
      method: "POST",
    });
    await load();
  } catch (err) {
    fail(err);
  }
}
async function saveMinutes(assembly: Assembly) {
  try {
    await api(`/api/assemblies/${assembly.id}/minutes`, {
      method: "PUT",
      body: { minutes: minutesDraft.value[assembly.id] ?? "" },
    });
    await load();
  } catch (err) {
    fail(err);
  }
}
function statusChip(status: string): { label: string; cls: string } {
  if (status === "open") return { label: t("assemblyOpen"), cls: "accent" };
  if (status === "closed") return { label: t("closed"), cls: "ok" };
  if (status === "cancelled") return { label: t("cancelled"), cls: "muted" };
  return { label: t("scheduled"), cls: "warn" };
}
const { busy: createBusy, run: createRun } = guarded(create);
</script>
<template>
  <div>
    <div class="page-head">
      <h1>{{ t("tabAssemblies") }}</h1>
      <span class="spacer" />
      <button type="button" class="btn primary" @click="openNew">
        {{ t("newAssembly") }}
      </button>
    </div>
    <div v-if="assemblies.length === 0" class="panel empty">
      {{ t("emptyAssemblies") }}
    </div>
    <div v-else class="stack">
      <div
        v-for="assembly in assemblies"
        :key="assembly.id"
        class="panel panel-pad"
      >
        <div class="section-title">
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
          <button
            v-if="assembly.status === 'scheduled'"
            type="button"
            class="btn ghost small"
            @click="setStatus(assembly, 'open')"
          >
            {{ t("openVoting") }}
          </button>
          <button
            v-if="assembly.status === 'scheduled'"
            type="button"
            class="btn link"
            @click="openReschedule(assembly)"
          >
            {{ t("reschedule") }}
          </button>
          <button
            v-if="assembly.status === 'scheduled'"
            type="button"
            class="btn link danger"
            @click="cancelling = assembly"
          >
            {{ t("cancelAssembly") }}
          </button>
          <button
            v-if="assembly.status === 'open'"
            type="button"
            class="btn ghost small"
            @click="generateMinutes(assembly)"
          >
            {{ t("generateMinutes") }}
          </button>
        </div>

        <div
          v-for="(item, index) in assembly.items"
          :key="item.id"
          style="padding: 10px 0; border-top: 1px solid var(--border)"
        >
          <p>
            <strong>{{ index + 1 }}.</strong> {{ item.title }}
          </p>
          <p class="tally">
            {{ t("voteYes") }}: {{ item.tally.yes }} ({{
              ppmToPct(item.tally.yesPpm)
            }}%) · {{ t("voteNo") }}: {{ item.tally.no }} ({{
              ppmToPct(item.tally.noPpm)
            }}%) · {{ t("voteAbstain") }}: {{ item.tally.abstain }} ({{
              ppmToPct(item.tally.abstainPpm)
            }}%)
          </p>
          <div
            v-if="assembly.status === 'open'"
            class="vote-row"
            style="margin-top: 8px"
          >
            <div style="width: 180px">
              <Picker
                :model-value="voteUnit[item.id] ?? units[0]?.id ?? ''"
                :label="t('voteForUnit')"
                :options="
                  units.map((u) => ({
                    value: u.id,
                    label: `${u.block ? u.block + ' · ' : ''}${u.label}`,
                  }))
                "
                @update:model-value="(v: string) => (voteUnit[item.id] = v)"
              />
            </div>
            <button
              type="button"
              class="vote-btn"
              :class="{ 'active-yes': currentVote(item) === 'yes' }"
              @click="vote(assembly, item, 'yes')"
            >
              {{ t("voteYes") }}
            </button>
            <button
              type="button"
              class="vote-btn"
              :class="{ 'active-no': currentVote(item) === 'no' }"
              @click="vote(assembly, item, 'no')"
            >
              {{ t("voteNo") }}
            </button>
            <button
              type="button"
              class="vote-btn"
              :class="{ 'active-abstain': currentVote(item) === 'abstain' }"
              @click="vote(assembly, item, 'abstain')"
            >
              {{ t("voteAbstain") }}
            </button>
          </div>
        </div>

        <div
          v-if="assembly.minutes || assembly.status === 'closed'"
          style="margin-top: 12px"
        >
          <h3>{{ t("minutes") }}</h3>
          <p v-if="assembly.minutes" class="minutes" style="margin-top: 8px">
            {{ assembly.minutes }}
          </p>
          <label style="margin-top: 10px">
            {{ t("minutes") }}
            <textarea v-model="minutesDraft[assembly.id]" rows="5" />
          </label>
          <div class="form-actions">
            <button
              type="button"
              class="btn ghost small"
              @click="saveMinutes(assembly)"
            >
              {{ t("saveMinutes") }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <Modal
      v-if="cancelling"
      :title="t('cancelAssembly')"
      @close="cancelling = null"
    >
      <p>{{ t("confirmCancelAssembly") }}</p>
      <div class="form-actions" style="margin-top: 16px">
        <button type="button" class="btn ghost" @click="cancelling = null">
          {{ t("close") }}
        </button>
        <button type="button" class="btn primary" @click="confirmCancel">
          {{ t("cancelAssembly") }}
        </button>
      </div>
    </Modal>

    <Modal
      v-if="modal"
      :title="editing ? t('rescheduleAssembly') : t('newAssembly')"
      @close="modal = false"
    >
      <form class="form" @submit.prevent="createRun">
        <label
          >{{ t("assemblyTitle") }}<input v-model="form.title" required
        /></label>
        <div class="form-row">
          <label
            >{{ t("assemblyDate") }}<input v-model="form.heldOn" required
          /></label>
          <label>{{ t("location") }}<input v-model="form.location" /></label>
        </div>
        <label v-if="!editing"
          >{{ t("agendaItems")
          }}<textarea v-model="form.items" rows="4" required />
        </label>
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
