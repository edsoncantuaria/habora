<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, type Component } from "vue";
import {
  Building2,
  CalendarCheck,
  ChevronsLeft,
  Ellipsis,
  House,
  Landmark,
  Plus,
  ReceiptText,
  ShieldCheck,
  Wallet,
  Wrench,
} from "lucide-vue-next";
import { CHANGED_EVENT, api } from "./api";
import Auth from "./Auth.vue";
import Landing from "./Landing.vue";
import Logo from "./components/Logo.vue";
import Picker from "./components/Picker.vue";
import AccountMenu from "./components/AccountMenu.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import Tooltip from "./components/Tooltip.vue";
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
import { START_KEY, initials, isoToBr, toastState } from "./ui";

const me = ref<Me | null>(null);
const view = ref<"landing" | "auth" | "app">("landing");
const authMode = ref<"login" | "register" | "forgot" | "reset">("login");
const resetToken = ref("");
const tab = ref("home");
const condos = ref<Condo[]>([]);
const selectedCondoId = ref(localStorage.getItem("habora-condo") ?? "");
const moreOpen = ref(false);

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

interface Dash {
  overdueCount: number;
  ticketsOpen: number;
  packagesWaiting: number;
  visitorsInside: number;
  nextAssembly: { title: string; heldOn: string; condoName: string } | null;
}
const dash = ref<Dash | null>(null);
async function loadDash() {
  try {
    dash.value = await api<Dash>("/api/dashboard");
  } catch {
    dash.value = null;
  }
}

const ICONS: Record<string, Component> = {
  home: House,
  condos: Building2,
  fees: ReceiptText,
  assemblies: CalendarCheck,
  tickets: Wrench,
  gate: ShieldCheck,
  accounts: Landmark,
  plan: Wallet,
};
const GROUPS = [
  { label: "navOperation", keys: ["home", "fees", "tickets", "gate"] },
  { label: "navCommunity", keys: ["condos", "assemblies"] },
  { label: "navFinance", keys: ["accounts", "plan"] },
] as const;
const tabLabel = (key: string) =>
  t(
    {
      home: "tabHome",
      condos: "tabCondos",
      fees: "tabFees",
      assemblies: "tabAssemblies",
      tickets: "tabTickets",
      gate: "tabGate",
      accounts: "tabAccounts",
      plan: "tabPlan",
    }[key] ?? key,
  );
const needsCondo = computed(() =>
  ["fees", "assemblies", "tickets", "gate", "accounts"].includes(tab.value),
);
const selectedCondo = computed(() =>
  condos.value.find((c) => c.id === selectedCondoId.value),
);

async function loadCondos() {
  const data = await api<{ condos: Condo[] }>("/api/condos");
  condos.value = data.condos;
  if (!condos.value.some((c) => c.id === selectedCondoId.value))
    selectedCondoId.value = condos.value[0]?.id ?? "";
}
async function enterApp(payload: Me) {
  me.value = payload;
  view.value = "app";
  if (sessionStorage.getItem(START_KEY) !== null) tab.value = "condos";
  await loadCondos();
  await loadDash();
}
async function refreshMe() {
  me.value = await api<Me>("/api/me");
  await loadCondos();
  await loadDash();
}
function selectCondo(id: string) {
  selectedCondoId.value = id;
  localStorage.setItem("habora-condo", id);
}
function go(key: string) {
  tab.value = key;
  moreOpen.value = false;
  void loadDash();
}
async function logout() {
  await api("/api/auth/logout", { method: "POST" });
  me.value = null;
  view.value = "landing";
  tab.value = "home";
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
  window.clearTimeout(settleTimer);
});
onMounted(async () => {
  window.addEventListener(CHANGED_EVENT, scheduleDash);
  const params = new URLSearchParams(location.search);
  const reset = params.get("reset");
  if (reset) {
    resetToken.value = reset;
    authMode.value = "reset";
    view.value = "auth";
    return;
  }
  try {
    await enterApp(await api<Me>("/api/me"));
  } catch {
    view.value = "landing";
  }
});
</script>
<template>
  <Landing
    v-if="view === 'landing'"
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
          @click="go('condos')"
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
            v-if="dash.ticketsOpen"
            type="button"
            class="widget-row"
            :aria-label="t('dashTickets')"
            v-tip="tipIf(t('dashTickets'))"
            @click="go('tickets')"
          >
            <span class="dot" />
            <span class="widget-label">{{ t("dashTickets") }}</span>
          </button>
          <button
            v-if="dash.overdueCount"
            type="button"
            class="widget-row"
            :aria-label="t('dashOverdue')"
            v-tip="tipIf(t('dashOverdue'))"
            @click="go('fees')"
          >
            <span class="dot error" />
            <span class="widget-label">{{ t("dashOverdue") }}</span>
          </button>
          <button
            v-if="dash.nextAssembly"
            type="button"
            class="widget-row widget-assembly"
            :aria-label="`${dash.nextAssembly.title} · ${isoToBr(dash.nextAssembly.heldOn)}`"
            v-tip="tipIf(dash.nextAssembly.title)"
            @click="go('assemblies')"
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
            v-if="!dash.ticketsOpen && !dash.overdueCount && !dash.nextAssembly"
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
          up
          @change="(v: string) => setLocale(v as Locale)"
        />
        <AccountMenu :user="me.user" up @plan="go('plan')" @logout="logout" />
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
        <Dashboard v-if="tab === 'home'" @go="go" />
        <Condos
          v-else-if="tab === 'condos'"
          :condos="condos"
          :selected-id="selectedCondoId"
          @changed="loadCondos"
          @select="selectCondo"
        />
        <div v-else-if="needsCondo && !selectedCondoId" class="panel empty">
          <p>{{ t("noCondoYet") }}</p>
          <p style="margin-top: 12px">
            <button type="button" class="btn primary" @click="go('condos')">
              {{ t("goCondos") }}
            </button>
          </p>
        </div>
        <Fees v-else-if="tab === 'fees'" :condo-id="selectedCondoId" />
        <Assemblies
          v-else-if="tab === 'assemblies'"
          :condo-id="selectedCondoId"
        />
        <Tickets v-else-if="tab === 'tickets'" :condo-id="selectedCondoId" />
        <Gate v-else-if="tab === 'gate'" :condo-id="selectedCondoId" />
        <Accounts v-else-if="tab === 'accounts'" :condo-id="selectedCondoId" />
        <Plan v-else-if="tab === 'plan'" :me="me" @changed="refreshMe" />
      </main>
    </div>

    <div v-if="moreOpen" class="more-sheet">
      <button
        v-for="key in ['tickets', 'gate', 'accounts', 'plan']"
        :key="key"
        type="button"
        @click="go(key)"
      >
        <component :is="ICONS[key]" :size="16" aria-hidden="true" />
        {{ tabLabel(key) }}
      </button>
    </div>
    <nav class="bottom-bar" aria-label="Habora">
      <button
        v-for="key in ['home', 'condos', 'fees', 'assemblies']"
        :key="key"
        type="button"
        :class="{ active: tab === key }"
        @click="go(key)"
      >
        <component :is="ICONS[key]" :size="17" aria-hidden="true" />
        {{ tabLabel(key) }}
      </button>
      <button
        type="button"
        :class="{ active: moreOpen }"
        @click="moreOpen = !moreOpen"
      >
        <Ellipsis :size="17" aria-hidden="true" />
        {{ t("more") }}
      </button>
    </nav>
  </div>

  <div
    v-if="toastState.message"
    class="toast"
    :class="toastState.kind"
    role="status"
  >
    <span>{{ toastState.message }}</span>
    <button
      v-if="toastState.action"
      type="button"
      class="toast-action"
      @click="
        toastState.action?.();
        toastState.message = '';
      "
    >
      {{ toastState.actionLabel }}
    </button>
  </div>
  <Tooltip />
</template>
