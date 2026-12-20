<script setup lang="ts">
import { computed, onMounted, ref, type Component } from "vue";
import {
  Building2,
  CalendarCheck,
  Ellipsis,
  House,
  Landmark,
  ReceiptText,
  ShieldCheck,
  Wallet,
  Wrench,
} from "lucide-vue-next";
import { api } from "./api";
import Auth from "./Auth.vue";
import Landing from "./Landing.vue";
import Logo from "./components/Logo.vue";
import Picker from "./components/Picker.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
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
import { isoToBr, toastState } from "./ui";

const me = ref<Me | null>(null);
const view = ref<"landing" | "auth" | "app">("landing");
const authMode = ref<"login" | "register" | "forgot" | "reset">("login");
const resetToken = ref("");
const tab = ref("home");
const condos = ref<Condo[]>([]);
const selectedCondoId = ref(localStorage.getItem("habora-condo") ?? "");
const moreOpen = ref(false);
const accountOpen = ref(false);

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
const counter = (key: string) =>
  key === "fees"
    ? dash.value?.overdueCount
    : key === "tickets"
      ? dash.value?.ticketsOpen
      : key === "gate"
        ? (dash.value?.packagesWaiting ?? 0) + (dash.value?.visitorsInside ?? 0)
        : 0;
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
onMounted(async () => {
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
  <div v-else-if="me" class="shell">
    <aside class="sidebar">
      <div class="sidebar-brand">
        <span class="brand"><Logo /> Habora</span>
        <span class="company-name">{{ me.company.name }}</span>
      </div>
      <div v-if="condos.length" class="condo-context">
        <img
          v-if="selectedCondo?.photo"
          :src="selectedCondo.photo"
          alt=""
          class="condo-thumb"
        />
        <Picker
          :model-value="selectedCondoId"
          :label="t('selectCondo')"
          :options="condos.map((c) => ({ value: c.id, label: c.name }))"
          @update:model-value="selectCondo"
        />
      </div>
      <button type="button" class="btn primary sidebar-cta" @click="go('fees')">
        {{ t("seeFees") }}
      </button>
      <nav class="sidebar-nav" aria-label="Habora">
        <div v-for="group in GROUPS" :key="group.label" class="nav-group">
          <p class="nav-group-label">{{ t(group.label) }}</p>
          <button
            v-for="key in group.keys"
            :key="key"
            type="button"
            class="nav-item"
            :class="{ active: tab === key }"
            :aria-current="tab === key ? 'page' : undefined"
            @click="go(key)"
          >
            <component :is="ICONS[key]" :size="16" aria-hidden="true" />
            <span class="nav-item-label">{{ tabLabel(key) }}</span>
            <span v-if="counter(key)" class="nav-count">
              {{ counter(key) }}
            </span>
          </button>
        </div>
      </nav>
      <div v-if="dash" class="sidebar-widget">
        <p class="nav-group-label">{{ t("sidebarToday") }}</p>
        <button
          v-if="dash.ticketsOpen"
          type="button"
          class="widget-row"
          @click="go('tickets')"
        >
          <span class="dot warn" />
          <span>{{ t("dashTickets") }}</span>
          <strong>{{ dash.ticketsOpen }}</strong>
        </button>
        <button
          v-if="dash.overdueCount"
          type="button"
          class="widget-row"
          @click="go('fees')"
        >
          <span class="dot error" />
          <span>{{ t("dashOverdue") }}</span>
          <strong>{{ dash.overdueCount }}</strong>
        </button>
        <button
          v-if="dash.nextAssembly"
          type="button"
          class="widget-row widget-assembly"
          @click="go('assemblies')"
        >
          <CalendarCheck :size="15" aria-hidden="true" />
          <span>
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
      <div class="sidebar-foot">
        <LanguagePicker
          :value="localeState.locale"
          :label="t('language')"
          @change="(v: string) => setLocale(v as Locale)"
        />
        <span class="menu-wrap">
          <button
            type="button"
            class="btn ghost account-btn"
            aria-haspopup="menu"
            :aria-expanded="accountOpen"
            :aria-label="t('accountActions')"
            @click="accountOpen = !accountOpen"
          >
            <strong>{{ me.user.name }}</strong>
            <Ellipsis :size="15" aria-hidden="true" />
          </button>
          <span v-if="accountOpen" class="menu-pop menu-up" role="menu">
            <span class="menu-note">{{ me.user.email }}</span>
            <button
              type="button"
              role="menuitem"
              @click="
                accountOpen = false;
                go('plan');
              "
            >
              {{ t("tabPlan") }}
            </button>
            <button type="button" role="menuitem" @click="logout">
              {{ t("logout") }}
            </button>
          </span>
        </span>
      </div>
    </aside>

    <div class="shell-main">
      <header class="mobile-bar">
        <span class="brand"><Logo /> Habora</span>
        <span class="topbar-spacer" />
        <LanguagePicker
          :value="localeState.locale"
          :label="t('language')"
          @change="(v: string) => setLocale(v as Locale)"
        />
        <span class="menu-wrap">
          <button
            type="button"
            class="btn ghost"
            aria-haspopup="menu"
            :aria-expanded="accountOpen"
            :aria-label="t('accountActions')"
            @click="accountOpen = !accountOpen"
          >
            <strong>{{ me.user.name }}</strong>
            <Ellipsis :size="15" aria-hidden="true" />
          </button>
          <span v-if="accountOpen" class="menu-pop" role="menu">
            <span class="menu-note">{{ me.user.email }}</span>
            <button
              type="button"
              role="menuitem"
              @click="
                accountOpen = false;
                go('plan');
              "
            >
              {{ t("tabPlan") }}
            </button>
            <button type="button" role="menuitem" @click="logout">
              {{ t("logout") }}
            </button>
          </span>
        </span>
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
</template>
