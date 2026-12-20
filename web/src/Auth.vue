<script setup lang="ts">
import { ref } from "vue";
import "./auth.css";
import { api } from "./api";
import Logo from "./components/Logo.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import { localeState, setLocale, t, type Locale } from "./i18n";
import type { Me } from "./types";
import { fail, toast } from "./ui";

const props = defineProps<{
  mode: "login" | "register" | "forgot" | "reset";
  resetToken?: string;
}>();
const emit = defineEmits<{
  done: [Me];
  switch: ["login" | "register" | "forgot"];
}>();
const mode = ref(props.mode);
const name = ref("");
const email = ref("");
const password = ref("");
const companyName = ref("");
const busy = ref(false);

async function submit() {
  busy.value = true;
  try {
    if (mode.value === "register") {
      const me = await api<Me>("/api/auth/register", {
        method: "POST",
        body: {
          name: name.value,
          email: email.value,
          password: password.value,
          companyName: companyName.value,
        },
      });
      emit("done", me);
    } else if (mode.value === "login") {
      const me = await api<Me>("/api/auth/login", {
        method: "POST",
        body: { email: email.value, password: password.value },
      });
      emit("done", me);
    } else if (mode.value === "forgot") {
      const res = await api<{ message: string }>("/api/auth/forgot", {
        method: "POST",
        body: { email: email.value },
      });
      toast(res.message);
      mode.value = "login";
    } else {
      await api("/api/auth/reset", {
        method: "POST",
        body: { token: props.resetToken ?? "", password: password.value },
      });
      toast(t("saveNewPassword"));
      mode.value = "login";
    }
  } catch (err) {
    fail(err);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="auth">
    <aside class="auth-side">
      <span class="brand"><Logo :size="28" tone="rail" /> Habora</span>
      <div class="auth-pitch">
        <Logo :size="72" tone="rail" class="auth-arch" />
        <p>{{ t("authPitch") }}</p>
      </div>
      <div class="auth-tiles" aria-hidden="true">
        <span v-for="n in 12" :key="n" :class="{ lit: n % 3 !== 0 }" />
      </div>
    </aside>
    <main class="auth-main">
      <div class="auth-bar">
        <span class="topbar-spacer" />
        <LanguagePicker
          :value="localeState.locale"
          :label="t('language')"
          @change="(v: string) => setLocale(v as Locale)"
        />
      </div>
      <div class="auth-card">
        <h1>
          {{
            mode === "register"
              ? t("openAccount")
              : mode === "forgot"
                ? t("forgot")
                : mode === "reset"
                  ? t("resetTitle")
                  : t("enterAccount")
          }}
        </h1>
        <form class="form" @submit.prevent="submit">
          <label v-if="mode === 'register'">
            {{ t("name") }}
            <input v-model="name" required autocomplete="name" />
          </label>
          <label v-if="mode === 'register'">
            {{ t("companyName") }}
            <input v-model="companyName" required autocomplete="organization" />
          </label>
          <label v-if="mode !== 'reset'">
            {{ t("email") }}
            <input v-model="email" type="email" required autocomplete="email" />
          </label>
          <label v-if="mode !== 'forgot'">
            {{ mode === "reset" ? t("newPassword") : t("password") }}
            <input
              v-model="password"
              type="password"
              required
              minlength="8"
              :autocomplete="
                mode === 'login' ? 'current-password' : 'new-password'
              "
            />
          </label>
          <button type="submit" class="btn primary" :disabled="busy">
            {{
              mode === "register"
                ? t("register")
                : mode === "forgot"
                  ? t("sendReset")
                  : mode === "reset"
                    ? t("saveNewPassword")
                    : t("login")
            }}
          </button>
        </form>
        <div class="auth-links">
          <button
            v-if="mode === 'login'"
            type="button"
            class="btn link"
            @click="mode = 'forgot'"
          >
            {{ t("forgot") }}
          </button>
          <button
            v-if="mode !== 'login'"
            type="button"
            class="btn link"
            @click="mode = 'login'"
          >
            {{ t("backToLogin") }}
          </button>
          <button
            v-if="mode === 'login'"
            type="button"
            class="btn link"
            @click="mode = 'register'"
          >
            {{ t("openAccount") }}
          </button>
        </div>
      </div>
    </main>
  </div>
</template>
