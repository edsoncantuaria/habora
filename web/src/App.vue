<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { CalendarCheck, ChevronsLeft, Plus } from "lucide-vue-next";
import { ApiError, CHANGED_EVENT, UNAUTHORIZED_EVENT, api } from "./api";
import Auth from "./Auth.vue";
import Landing from "./Landing.vue";
import LoadState from "./components/LoadState.vue";
import Logo from "./components/Logo.vue";
import Picker from "./components/Picker.vue";
import AccountMenu from "./components/AccountMenu.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import Toast from "./components/Toast.vue";
import Tooltip from "./components/Tooltip.vue";
import BottomNav from "./components/BottomNav.vue";
import { GROUPS, ICONS, tabLabel } from "./lib/nav";
import {
  NOTICE_TARGET,
  notices,
  type NoticeCounts,
  type NoticeKind,
} from "./lib/notices";
import CondoModal from "./panels/condos/CondoModal.vue";
import { localeState, setLocale, t, type Locale } from "./i18n";
import Accounts from "./panels/Accounts.vue";
import Assemblies from "./panels/Assemblies.vue";
import Condos from "./panels/Condos.vue";
import Dashboard from "./panels/Dashboard.vue";
import Fees from "./panels/Fees.vue";
import Gate from "./panels/Gate.vue";
import Plan from "./panels/Plan.vue";
import Tickets from "./panels/Tickets.vue";
import type { Condo, Me } from "./types";
import { vTip } from "./tooltip";
import { START_KEY, fail, initials, isoToBr, toast } from "./ui";

const me = ref<Me | null>(null);
const view = ref<"boot" | "offline" | "landing" | "auth" | "app">("boot");
const authMode = ref<"login" | "register" | "forgot" | "reset">("login");
const resetToken = ref("");
const tab = ref("home");
const condos = ref<Condo[]>([]);
const selectedCondoId = ref(localStorage.getItem("habora-condo") ?? "");
const addingCondo = ref(false);
/** Recorte pedido por um aviso; a visita remonta a tela mesmo já estando nela. */
const entry = ref("");
const visit = ref(0);
const condosReady = ref(false);
const condosError = ref("");
/** Muda quando um cadastro feito pelo casco precisa recarregar a tela atual. */
const version = ref(0);

const SIDE_KEY = "habora-side-collapsed";
const collapsed = ref(localStorage.getItem(SIDE_KEY) === "1");
const settling = ref(false);
let settleTimer = 0;
function toggleSide() {
  collapsed.value = !collapsed.value;
  localStorage.setItem(SIDE_KEY, collapsed.value ? "1" : "0");
  settling.value = true;
  window.clearTimeout(settleTimer);
  settleTimer = window.setTimeout(() => (settling.value = false), 520);
}
/** Tooltip só com o painel recolhido: expandido, o rótulo já está visível. */
const tipIf = (text: string) => (collapsed.value ? text : "");

interface Dash extends NoticeCounts {
  condos: number;
  nextAssembly: {
    title: string;
    heldOn: string;
    condoId: string;
    condoName: string;
  } | null;
}
const dash = ref<Dash | null>(null);
let dashTurn = 0;
async function loadDash() {
  const turn = ++dashTurn;
  try {
    const data = await api<Dash>("/api/dashboard");
    if (turn === dashTurn) dash.value = data;
  } catch {
    // o contador do menu fica como estava; cada tela mostra o próprio erro
  }
}

const needsCondo = computed(() =>
  ["fees", "assemblies", "tickets", "gate", "accounts"].includes(tab.value),
);
const selectedCondo = computed(() =>
  condos.value.find((c) => c.id === selectedCondoId.value),
);

async function loadCondos() {
  try {
    const data = await api<{ condos: Condo[] }>("/api/condos");
    condos.value = data.condos;
    condosReady.value = true;
    condosError.value = "";
    if (!condos.value.some((c) => c.id === selectedCondoId.value))
      selectedCondoId.value = condos.value[0]?.id ?? "";
  } catch (err) {
    // Sem lista não dá para dizer que não há condomínio: a tela pede nova tentativa.
    if (!condosReady.value)
      condosError.value = err instanceof Error ? err.message : String(err);
    else fail(err);
  }
}
async function enterApp(payload: Me) {
  me.value = payload;
  view.value = "app";
  if (sessionStorage.getItem(START_KEY) !== null) tab.value = "condos";
  await loadCondos();
  await loadDash();
}
async function refreshMe() {
  try {
    me.value = await api<Me>("/api/me");
  } catch (err) {
    fail(err);
    return;
  }
  await loadCondos();
  await loadDash();
}
function selectCondo(id: string) {
  selectedCondoId.value = id;
  entry.value = "";
  localStorage.setItem("habora-condo", id);
}
function go(key: string, view = "") {
  entry.value = view;
  if (view) visit.value += 1;
  tab.value = key;
  void loadDash();
}
/** Abre, no condomínio do aviso, a lista que ele contou. */
function openNotice(kind: NoticeKind, condoId: string) {
  selectCondo(condoId);
  go(NOTICE_TARGET[kind].tab, NOTICE_TARGET[kind].view);
}
function openAssembly(condoId: string) {
  selectCondo(condoId);
  go("assemblies");
}
const sideNotices = computed(() =>
  dash.value ? notices(dash.value, ["tickets", "overdue"]) : [],
);
function noticeName(label: string, condoName: string) {
  return (dash.value?.condos ?? 0) > 1
    ? `${t(label)} · ${condoName}`
    : t(label);
}
async function onCondoCreated(id: string) {
  await loadCondos();
  selectCondo(id);
  version.value += 1;
  await loadDash();
}
function seePlans() {
  addingCondo.value = false;
  go("plan");
}
function leave(target: "landing" | "auth") {
  me.value = null;
  view.value = target;
  tab.value = "home";
  condos.value = [];
  condosReady.value = false;
  dash.value = null;
  addingCondo.value = false;
}
async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
    leave("landing");
  } catch (err) {
    fail(err);
  }
}
function onUnauthorized() {
  if (view.value !== "app") return;
  authMode.value = "login";
  leave("auth");
  toast(t("sessionExpired"), "warn");
}
// Falha de rede ou do servidor não é sessão expirada: oferece tentar de novo.
async function boot() {
  view.value = "boot";
  try {
    await enterApp(await api<Me>("/api/me"));
  } catch (err) {
    view.value =
      err instanceof ApiError && err.status === 401 ? "landing" : "offline";
  }
}
let dashTimer = 0;
function scheduleDash() {
  window.clearTimeout(dashTimer);
  dashTimer = window.setTimeout(() => {
    if (view.value === "app") void loadDash();
  }, 250);
}
onBeforeUnmount(() => {
  window.removeEventListener(CHANGED_EVENT, scheduleDash);
  window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  window.clearTimeout(settleTimer);
  window.clearTimeout(dashTimer);
});
onMounted(async () => {
  window.addEventListener(CHANGED_EVENT, scheduleDash);
  window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  const params = new URLSearchParams(location.search);
  const reset = params.get("reset");
  if (reset) {
    resetToken.value = reset;
    authMode.value = "reset";
    view.value = "auth";
    return;
  }
  await boot();
});
</script>
<template>
  <div v-if="view === 'boot'" class="boot" aria-live="polite">
    {{ t("loading") }}
  </div>
  <div v-else-if="view === 'offline'" class="boot" role="alert">
    <p>{{ t("networkError") }}</p>
    <button type="button" class="btn primary" @click="boot">
      {{ t("retry") }}
    </button>
  </div>
  <Landing
    v-else-if="view === 'landing'"
    @register="
      authMode = 'register';
      view = 'auth';
    "
    @login="
      authMode = 'login';
      view = 'auth';
    "
  />
  <Auth
    v-else-if="view === 'auth'"
    :mode="authMode"
    :reset-token="resetToken"
    @done="enterApp"
    @switch="(m) => (authMode = m)"
  />
  <div
    v-else-if="me"
    class="shell"
    :class="{ 'side-collapsed': collapsed, settling }"
  >
    <aside class="rail" :aria-label="t('selectCondo')">
      <Logo :size="30" tone="rail" />
      <div class="rail-list">
        <button
          v-for="condo in condos"
          :key="condo.id"
          type="button"
          class="rail-condo"
          :class="{ active: condo.id === selectedCondoId }"
          :aria-label="condo.name"
          :aria-pressed="condo.id === selectedCondoId"
          v-tip="condo.name"
          @click="selectCondo(condo.id)"
        >
          <img v-if="condo.photo" :src="condo.photo" alt="" />
          <span v-else>{{ initials(condo.name) }}</span>
        </button>
        <button
          type="button"
          class="rail-add"
          :aria-label="t('goCondos')"
          v-tip="t('goCondos')"
          @click="addingCondo = true"
        >
          <Plus :size="18" aria-hidden="true" />
        </button>
      </div>
    </aside>
    <aside class="panel-side">
      <div class="side-head">
        <div class="side-brand">
          <span class="brand">Habora</span>
          <span class="company-name">{{ me.company.name }}</span>
        </div>
        <button
          type="button"
          class="icon-btn side-toggle"
          :aria-label="t('sidePanelToggle')"
          :aria-expanded="!collapsed"
          aria-controls="side-body"
          v-tip="t('sidePanelToggle')"
          @click="toggleSide"
        >
          <ChevronsLeft :size="16" aria-hidden="true" />
        </button>
      </div>
      <div id="side-body" class="side-scroll">
        <div
          v-if="selectedCondo"
          class="condo-card"
          v-tip="tipIf(selectedCondo.name)"
        >
          <span class="condo-card-photo">
            <img v-if="selectedCondo.photo" :src="selectedCondo.photo" alt="" />
            <span v-else>{{ initials(selectedCondo.name) }}</span>
          </span>
          <span>
            <strong>{{ selectedCondo.name }}</strong>
            <small>{{ selectedCondo.address || t("units") }}</small>
          </span>
        </div>
        <button
          v-if="tab !== 'fees' && !collapsed"
          type="button"
          class="btn side-cta"
          :class="tab === 'home' ? 'primary' : 'ghost'"
          @click="go('fees')"
        >
          {{ t("seeFees") }}
        </button>
        <nav class="side-nav" aria-label="Habora">
          <div
            v-for="(group, gi) in GROUPS"
            :key="group.label"
            class="nav-group"
          >
            <p class="nav-group-label">
              <span>{{ t(group.label) }}</span>
            </p>
            <button
              v-for="(key, ki) in group.keys"
              :key="key"
              type="button"
              class="nav-item"
              :class="{ active: tab === key }"
              :style="{ '--i': gi * 4 + ki }"
              :aria-current="tab === key ? 'page' : undefined"
              :aria-label="tabLabel(key)"
              v-tip="tipIf(tabLabel(key))"
              @click="go(key)"
            >
              <component :is="ICONS[key]" :size="16" aria-hidden="true" />
              <span class="nav-item-label">{{ tabLabel(key) }}</span>
            </button>
          </div>
        </nav>
        <div v-if="dash" class="side-widget">
          <p class="nav-group-label">
            <span>{{ t("sidebarToday") }}</span>
          </p>
          <button
            v-for="row in sideNotices"
            :key="`${row.kind}-${row.condoId}`"
            type="button"
            class="widget-row"
            :aria-label="noticeName(row.label, row.condoName)"
            v-tip="tipIf(noticeName(row.label, row.condoName))"
            @click="openNotice(row.kind, row.condoId)"
          >
            <span class="dot" :class="row.dot" />
            <span class="widget-label">
              {{ t(row.label) }}
              <small v-if="dash.condos > 1">{{ row.condoName }}</small>
            </span>
          </button>
          <button
            v-if="dash.nextAssembly"
            type="button"
            class="widget-row widget-assembly"
            :aria-label="`${dash.nextAssembly.title} · ${isoToBr(dash.nextAssembly.heldOn)}`"
            v-tip="tipIf(dash.nextAssembly.title)"
            @click="openAssembly(dash.nextAssembly.condoId)"
          >
            <CalendarCheck :size="15" aria-hidden="true" />
            <span class="widget-label">
              {{ dash.nextAssembly.title }}
              <small>
                {{ dash.nextAssembly.condoName }} ·
                {{ isoToBr(dash.nextAssembly.heldOn) }}
              </small>
            </span>
          </button>
          <p
            v-if="!sideNotices.length && !dash.nextAssembly"
            class="hint widget-empty"
          >
            {{ t("todayEmpty") }}
          </p>
        </div>
      </div>
      <div class="side-foot">
        <LanguagePicker
          :value="localeState.locale"
          :label="t('language')"
          @change="(v: string) => setLocale(v as Locale)"
        />
        <AccountMenu :user="me.user" @plan="go('plan')" @logout="logout" />
      </div>
    </aside>

    <div class="shell-main">
      <header class="mobile-bar">
        <span class="brand"><Logo :size="24" tone="rail" /> Habora</span>
        <span class="topbar-spacer" />
        <LanguagePicker
          :value="localeState.locale"
          :label="t('language')"
          @change="(v: string) => setLocale(v as Locale)"
        />
        <AccountMenu :user="me.user" @plan="go('plan')" @logout="logout" />
      </header>
      <div v-if="condos.length" class="mobile-condo">
        <Picker
          :model-value="selectedCondoId"
          :label="t('selectCondo')"
          :options="condos.map((c) => ({ value: c.id, label: c.name }))"
          @update:model-value="selectCondo"
        />
      </div>

      <main class="page">
        <LoadState
          v-if="!condosReady && tab !== 'home' && tab !== 'plan'"
          :ready="false"
          :loading="!condosError"
          :error="condosError"
          @retry="loadCondos"
        />
        <Dashboard
          v-else-if="tab === 'home'"
          :key="version"
          @go="go"
          @notice="openNotice"
          @new-condo="addingCondo = true"
        />
        <Condos
          v-else-if="tab === 'condos'"
          :condos="condos"
          :selected-id="selectedCondoId"
          @changed="loadCondos"
          @select="selectCondo"
          @plans="seePlans"
        />
        <div v-else-if="needsCondo && !selectedCondoId" class="panel empty">
          <p>{{ t("noCondoYet") }}</p>
          <p class="empty-cta">
            <button
              type="button"
              class="btn primary"
              @click="addingCondo = true"
            >
              {{ t("goCondos") }}
            </button>
          </p>
        </div>
        <!-- A chave por condomínio descarta filtros, rascunhos e respostas do anterior. -->
        <Fees
          v-else-if="tab === 'fees'"
          :key="`fees-${selectedCondoId}-${visit}`"
          :condo-id="selectedCondoId"
          :start-view="entry === 'late' ? 'late' : 'month'"
          @condos="go('condos')"
        />
        <Assemblies
          v-else-if="tab === 'assemblies'"
          :key="`asm-${selectedCondoId}`"
          :condo-id="selectedCondoId"
        />
        <Tickets
          v-else-if="tab === 'tickets'"
          :key="`tkt-${selectedCondoId}-${visit}`"
          :start-filter="entry"
          :condo-id="selectedCondoId"
        />
        <Gate
          v-else-if="tab === 'gate'"
          :key="`gate-${selectedCondoId}-${visit}`"
          :start-view="entry"
          :condo-id="selectedCondoId"
        />
        <Accounts
          v-else-if="tab === 'accounts'"
          :key="`acc-${selectedCondoId}`"
          :condo-id="selectedCondoId"
        />
        <Plan v-else-if="tab === 'plan'" :me="me" @changed="refreshMe" />
      </main>
    </div>

    <BottomNav :tab="tab" @go="go" />
  </div>

  <CondoModal
    v-if="addingCondo"
    @close="addingCondo = false"
    @saved="onCondoCreated"
    @plans="seePlans"
  />
  <Toast />
  <Tooltip />
</template>
