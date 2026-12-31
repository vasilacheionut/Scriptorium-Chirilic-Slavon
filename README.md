# Scriptorium Chirilic & Slavon

Aplicație web React + TypeScript (`.tsx` / `.ts`) pentru transliterare bidirecțională **Română (Latin) ↔ Chirilică Românească & Slavonă**, decodare *titlo* (*Nomina Sacra*), calculator de **Cifre Chirilice** și ghid paleografic.

## Publicare automată pe GitHub Pages (`.yml`)

Proiectul conține workflow-ul `.github/workflows/deploy.yml`, pregătit pentru build și publicare automată:

1. Încarcă proiectul pe GitHub (folosind butonul GitHub din AI Studio sau `git push` pe ramura `main`).
2. În repository-ul tău de pe GitHub, intră în **Settings → Pages**.
3. La **Build and deployment → Source**, selectează **GitHub Actions**.

La fiecare push pe `main` (sau manual din tab-ul **Actions → Run workflow**), aplicația este compilată cu Vite și publicată automat pe GitHub Pages.

https://scriptorium-chirilic-slavon.ai.studio/  
https://vasilacheionut.github.io/Scriptorium-Chirilic-Slavon/

