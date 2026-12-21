import { createApp } from "vue";
import "@fontsource-variable/manrope";
import "@fontsource-variable/sora";
import App from "./App.vue";
import { setLocale, localeState } from "./i18n";
import "./styles.css";
import "./shell.css";
import "./controls.css";

setLocale(localeState.locale);
createApp(App).mount("#app");
