name: Check Catalog Links

on:
  schedule:
    - cron: "0 */12 * * *" # Cada 12 horas
  workflow_dispatch: {} # Botón para probarlo manual

permissions:
  contents: read
  actions: write

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Descargar repositorio
        uses: actions/checkout@v4

      - name: Configurar Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Instalar nodemailer
        run: npm install --no-save nodemailer

      - name: Revisar catálogo y reportar
        env:
          CATALOG_URL: ${{ vars.CATALOG_URL }}
          FORCE_EMAIL: ${{ vars.FORCE_EMAIL || 'true' }}
          TO_EMAIL: juradooscarg@gmail.com
          SMTP_HOST: ${{ secrets.SMTP_HOST }}
          SMTP_PORT: ${{ secrets.SMTP_PORT }}
          SMTP_USER: ${{ secrets.SMTP_USER }}
          SMTP_PASS: ${{ secrets.SMTP_PASS }}
        run: node .github/scripts/check-catalog.mjs

      - name: Guardar reporte como artefacto privado
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: catalog-health-report
          path: health-report.json
          retention-days: 14
