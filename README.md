# erp-front

Frontend Vue 3 / Vite pour l'ERP de chiffrage artisans.

## Configuration backend

Modifier `public/config.json` :

```json
{
  "apiBaseUrl": "http://127.0.0.1:8081/api"
}
```

Ce fichier est charge au demarrage de l'application, ce qui permet de changer l'URL du backend sans rebuild.

## Lancer

```bash
npm install
npm run dev
```

Application par defaut : `http://localhost:5173`
