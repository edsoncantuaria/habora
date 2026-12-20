# Habora

Condominios en Habora: condominios, unidades y residentes con foto, cuota mensual repartida por fracción ideal, cobro de 1 a 12 cuotas (con pago parcial), morosidad con multa e intereses configurables, asambleas con orden del día, votación por unidad y acta, incidencias con foto, portería con visitantes y paquetes y rendición de cuentas mensual.

![Landing de Habora](capturas/landing-1440.png)
![Hoy en el condominio](capturas/inicio-1440.png)
![Cobros y morosidad](capturas/cobrancas-1440.png)
![Cobros en el celular](capturas/cobrancas-390.png)

## Funcionalidades

- Condominios con foto, día de vencimiento, multa (%) e intereses al mes (%); unidades con bloque y fracción ideal; residentes (propietarios e inquilinos) con foto y contacto.
- Presupuesto del mes y cuotas repartidas por fracción ideal, centavo a centavo, con resto distribuido de forma determinística. Generar de nuevo el mismo periodo nunca duplica la cuota de la unidad.
- Cobro de cualquier cuota abierta, entera o en parte: Pix copia y pega (código EMV real con CRC), checkout de Stripe o Mercado Pago de 1 a 12 cuotas, con webhooks firmados e idempotentes. Lo recibido fuera del sistema se registra a mano y la cuota se salda.
- Morosidad por unidad, con multa e intereses pro-rata aplicados automáticamente.
- Asambleas con orden del día, votación por unidad (contada por unidades y por fracción ideal) y acta generada desde el resultado.
- Incidencias con foto, prioridad y estado; visitantes que entran y salen y paquetes recibidos y entregados en portería.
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

La configuración viene de variables de entorno (ver `.env.example`): `PORT`, `APP_URL`, `HABORA_DB`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperar la contraseña y proveedores de pago (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Sin SMTP o sin proveedor, la acción afectada falla con un error claro que nombra la variable faltante — nada se simula.

## Verificar

```bash
npm run check      # tipos + lint + formato
npm test           # Vitest
npm run test:e2e   # Playwright, flujo completo del condominio
npm run screenshots
```

## Publicar

Ejecuto el proceso compilado detrás de cualquier proxy inverso, con las variables de arriba y un volumen persistente para `HABORA_DB`. Apunto los webhooks de Stripe y Mercado Pago a `/api/webhooks/stripe` y `/api/webhooks/mercadopago` en el `APP_URL` público.
