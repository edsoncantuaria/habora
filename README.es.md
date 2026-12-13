# Mevra

Administro mis condominios en Mevra: condominios, unidades y residentes con foto, cuota mensual repartida por fracción ideal, cobro de 1 a 12 cuotas (con pago parcial), morosidad con multa e intereses configurables, asambleas con orden del día, votación por unidad y acta, incidencias con foto, portería con visitantes y paquetes y rendición de cuentas mensual.

![Landing de Mevra](capturas/landing-1440.png)
![Mis cobros y morosidad](capturas/cobrancas-1440.png)
![Mis cobros en el celular](capturas/cobrancas-390.png)

## Lo que hago en ella

- Registro condominios con foto, día de vencimiento, multa (%) e intereses al mes (%); unidades con bloque y fracción ideal; residentes (propietarios e inquilinos) con foto y contacto.
- Informo el presupuesto del mes y genero las cuotas repartidas por fracción ideal, centavo a centavo, con resto distribuido de forma determinística. Generar de nuevo el mismo periodo nunca duplica la cuota de la unidad.
- Cobro cualquier cuota abierta, entera o en parte: Pix copia y pega (código EMV real con CRC), checkout de Stripe o Mercado Pago de 1 a 12 cuotas, con webhooks firmados e idempotentes. Lo recibido fuera del sistema lo registro a mano y la cuota se salda.
- Sigo la morosidad por unidad, con multa e intereses pro-rata aplicados automáticamente.
- Programo asambleas con orden del día, abro la votación por unidad (contada por unidades y por fracción ideal) y genero el acta desde el resultado.
- Abro incidencias con foto, prioridad y estado; registro visitantes que entran y salen y paquetes recibidos y entregados en portería.
- Rendición de cuentas mensual: cuotas recibidas, otros ingresos, gastos por categoría, saldo del mes y saldo acumulado.
- Planes con límite aplicado (condominios y unidades), cobrados de la misma forma, con parcial.
- Interfaz en portugués, inglés y español. Solo componentes propios: nada de diálogos, selectores, calendarios o botones de archivo nativos.

## Stack

Vue 3 + Vite + TypeScript al frente, Hono + `node:sqlite` detrás, Vitest y Playwright en las pruebas. Un proceso Node sirve la API y el front compilado.

## Ejecutar

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

La configuración viene de variables de entorno (ver `.env.example`): `PORT`, `APP_URL`, `MEVRA_DB`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperar la contraseña y proveedores de pago (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Sin SMTP o sin proveedor, la acción afectada falla con un error claro que nombra la variable faltante — nada se simula.

## Verificar

```bash
npm run check      # tipos + lint + formato
npm test           # Vitest
npm run test:e2e   # Playwright, flujo completo del condominio
npm run screenshots
```

## Publicar

Ejecuto el proceso compilado detrás de cualquier proxy inverso, con las variables de arriba y un volumen persistente para `MEVRA_DB`. Apunto los webhooks de Stripe y Mercado Pago a `/api/webhooks/stripe` y `/api/webhooks/mercadopago` en el `APP_URL` público.
