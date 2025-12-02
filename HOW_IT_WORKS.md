# Comment le Système de Synchronisation Fonctionne

## Vue d'ensemble

Le système synchronise automatiquement les **Bons de sortie (Exit Vouchers)** de Colivry vers une agence de livraison (GoodDelivery ou Youdel), puis met à jour les statuts de retour de l'agence vers Colivry.

```
Colivry (Source) → Agence (GoodDelivery/Youdel) → Colivry (Mise à jour statuts)
```

**Agences supportées :**
- **GoodDelivery** : `https://gooddelivery.ma`
- **Youdel** : `https://clients.youdel.ma`

L'utilisateur peut choisir l'agence dans l'interface de monitoring.

---

## Architecture

### Composants

1. **Backend Node.js** (`backend/server.js`)
   - Serveur Express sur le port 4000
   - Gère les appels API Colivry et GoodDelivery
   - Logique de mapping et transformation des données
   - Monitoring en temps réel

2. **Interface Web** (`monitor.html`)
   - Dashboard de monitoring
   - Contrôle manuel des synchronisations
   - Visualisation des métriques et logs

3. **Configuration** (`.env`)
   - Tokens d'authentification
   - URLs des APIs
   - Clés d'accès

---

## Flux de Synchronisation

### 1. Récupération des Bons de Sortie (Colivry → Backend)

**Endpoint Colivry :**
```
GET https://www.colivry.co/api/v1/exit-vouchers
Authorization: Bearer <TOKEN>
```

**Réponse Colivry :**
```json
{
  "data": [
    {
      "key": "BLS-20250710180045906",
      "orders": [
        {
          "key": "CLV-20250710163933884",
          "article_name": "1 Anonymous, 1 لا تثق بأحد",
          "quantity": 2,
          "price": 98,
          "phone": "0662716901",
          "address": "E 46 N 16 20010 Casablanca",
          "client": { "first_name": "CHAHID", "last_name": "ACHRAF" },
          "city": { "city_name": "Casablanca" }
        }
      ]
    }
  ]
}
```

**Code :** `backend/server.js` ligne 277-327
- Route : `GET /api/exit-vouchers`
- Vérifie le token Colivry
- Appelle l'API Colivry avec pagination
- Retourne les bons de sortie avec leurs commandes

---

### 2. Transformation des Données (Mapping)

**Fonctions de mapping :**
- `mapToGoodDeliveryForm(order)` - ligne 128-154 : Pour GoodDelivery
- `mapToYoudelForm(order)` - ligne 156-172 : Pour Youdel

L'agence sélectionnée détermine quelle fonction de mapping est utilisée.

**Transformation Colivry → GoodDelivery :**

| Champ Colivry | Champ GoodDelivery | Format |
|--------------|-------------------|--------|
| `order.key` | `code2` | ID Intern (CLV-*) |
| `order.article_name` | `product` | `,product` (virgule préfixe) |
| `order.quantity` | `qty` | `,1` (virgule préfixe) |
| `order.price` | `price` | String |
| `order.client.first_name + last_name` | `fullname` | Nom complet |
| `order.phone` | `phone` | Téléphone |
| `order.city.city_name` | `city` | Ville |
| `order.address` | `address` | Adresse |
| `order.remark` | `note` | Note |

**Champs fixes ajoutés :**
- `id=0` (nouveau enregistrement)
- `client=287` (ID client GoodDelivery)
- `action=addramassage` (action requise)
- `change=0`, `openpackage=0`, `express=0` (options)

**Exemple de payload final :**
```
id=0&client=287&fullname=CHAHID+ACHRAF&phone=0662716901&code2=CLV-20250710163933884&city=Casablanca&address=E+46+N+16+20010+Casablanca&product=%2C1+Anonymous%2C+1+%D9%84%D8%A7+%D8%AA%D8%AB%D9%82+%D8%A8%D8%A3%D8%AD%D8%AF&qty=%2C2&price=98&note=-&change=0&openpackage=0&express=0&action=addramassage
```

---

### 3. Envoi vers l'Agence

**Endpoints selon l'agence :**

**GoodDelivery :**
```
POST https://gooddelivery.ma/is-admin/inc/ramassage.php
Content-Type: application/x-www-form-urlencoded
```

**Youdel :**
```
POST https://clients.youdel.ma/pickup-request?action=add
Content-Type: application/x-www-form-urlencoded
Headers: api_key, api_id (dans le body)
```

**Fonctions :**
- `postToGoodDelivery(formPayload)` - ligne 174-270 : Pour GoodDelivery
- `postToYoudel(formPayload)` - ligne 272-360 : Pour Youdel

**Processus :**
1. Convertit le payload en `URLSearchParams`
2. Envoie en `application/x-www-form-urlencoded`
3. Vérifie la réponse (HTML ou JSON)
4. Détecte les erreurs (status non-2xx, HTML d'erreur)
5. Retourne le résultat

**Gestion d'erreurs :**
- Réponses HTML → considérées comme erreurs
- Status 4xx/5xx → exceptions levées
- Timeout après 15 secondes

---

### 4. Synchronisation Complète

**Route :** `POST /api/sync/exit-vouchers-to-agency` - ligne 500-630

**Paramètres :**
- `agency` : `"gooddelivery"` ou `"youdel"` (requis)
- `page` : Numéro de page (défaut: 1)
- `limit` : Nombre d'éléments par page (défaut: 50)

**Route legacy (compatibilité) :** `POST /api/sync/exit-vouchers-to-gooddelivery` - redirige vers la nouvelle route avec `agency=gooddelivery`

**Flux étape par étape :**

```
1. Créer un "run" de synchronisation (statut: running)
   ↓
2. Récupérer les exit-vouchers depuis Colivry
   ↓
3. Pour chaque voucher :
   ├─ Pour chaque order dans le voucher :
   │  ├─ Transformer l'order (mapToGoodDeliveryForm)
   │  ├─ Envoyer vers GoodDelivery (postToGoodDelivery)
   │  ├─ Succès → incrémenter success, ajouter aux détails
   │  └─ Erreur → incrémenter failed, logger l'erreur
   └─ Continuer avec le suivant
   ↓
4. Marquer le run comme "completed" ou "failed"
   ↓
5. Retourner le résumé (processed, success, failed, details)
```

**Logging :**
- Chaque étape est loggée dans la console serveur
- Progression toutes les 5 commandes
- Erreurs détaillées avec payloads

---

### 5. Mise à Jour des Statuts (GoodDelivery → Colivry)

**Webhook GoodDelivery :**
```
POST http://localhost:4000/webhook/gooddelivery
Content-Type: application/json

{
  "code": "CLV-20250710163933884",
  "status": "Livré",
  "date_report": "2025-12-01T18:30:00Z",
  "note": "Livré avec succès"
}
```

**Route :** `POST /webhook/gooddelivery` - ligne 490-550

**Processus :**
1. Reçoit le webhook de GoodDelivery
2. Extrait le code Colivry (`code`) et le statut GoodDelivery (`status`)
3. **Mappe le statut** via `STATUS_MAPPING` (ligne 321-360)
   - Ex: "Livré" → "delivered"
   - Ex: "Retourné" → "returned"
4. Met à jour Colivry via `updateColivryOrderStatus()` (ligne 362-400)
   - Essaie `PUT /orders/{id}/status`
   - Sinon essaie `PUT /orders/{id}`
   - Sinon essaie `PATCH /orders/{id}`
5. Retourne le résultat à GoodDelivery

**Mapping des statuts :**
- 50+ statuts GoodDelivery mappés vers Colivry
- Gestion des variantes ("Livré", "livre(facture)")
- Statuts inconnus → erreur 400

---

## Interface de Monitoring

### Dashboard (`monitor.html`)

**Sections principales :**

1. **Configuration**
   - Affiche les URLs et tokens (masqués)
   - Statut de configuration (OK/ERREUR)

2. **Contrôle des Flux**
   - **"Bons de sortie → Créer colis"** : Lance la sync complète
   - **"Aperçu JSON"** : Charge les exit-vouchers sans sync
   - **"Charger /orders/all"** : Charge les commandes Colivry
   - **"Webhook GoodDelivery"** : Affiche l'URL du webhook

3. **Métriques**
   - Nombre de bons de sortie
   - Nombre de colis Colivry
   - Sync réussies/échouées

4. **Monitoring**
   - Liste des dernières exécutions
   - Logs en temps réel
   - Auto-refresh toutes les 5 secondes

### API Endpoints

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/config` | GET | Configuration actuelle |
| `/api/exit-vouchers` | GET | Liste des bons de sortie Colivry |
| `/api/colivry/orders` | GET | Liste des commandes Colivry |
| `/api/sync/exit-vouchers-to-agency` | POST | Lance la synchronisation vers l'agence sélectionnée |
| `/api/sync/exit-vouchers-to-gooddelivery` | POST | Legacy: Lance la sync vers GoodDelivery (redirige vers `/api/sync/exit-vouchers-to-agency`) |
| `/api/monitor/runs` | GET | Historique des exécutions |
| `/webhook/gooddelivery` | POST | Webhook pour mises à jour de statut |

---

## Gestion des Erreurs

### Erreurs Colivry

**401 Unauthorized**
- Token manquant ou expiré
- **Solution :** Vérifier `COLIVRY_ACCESS_TOKEN` dans `.env`

**403 Forbidden**
- Permissions insuffisantes
- **Solution :** Utiliser un compte avec accès `/exit-vouchers`

**404 Not Found**
- Endpoint incorrect
- **Solution :** Vérifier `COLIVRY_API_BASE_URL`

### Erreurs GoodDelivery

**HTML Error Page**
- Champs manquants ou incorrects
- Format de données invalide
- **Solution :** Vérifier le mapping dans `mapToGoodDeliveryForm()`

**4xx/5xx Status**
- Erreur serveur GoodDelivery
- **Solution :** Vérifier les logs serveur pour détails

### Logs et Debugging

**Console Serveur Node.js :**
- Tous les appels API sont loggés
- Payloads envoyés et réponses reçues
- Erreurs avec stack traces

**Interface Web :**
- Logs en temps réel dans le panneau "LOG ÉVÈNEMENTS"
- Détails des échecs dans les runs
- Messages d'erreur détaillés

---

## Configuration

### Fichier `.env`

```env
# Colivry Configuration
COLIVRY_API_BASE_URL=https://www.colivry.co/api/v1
COLIVRY_ACCESS_TOKEN=38290|P2R2lRdz5bmdQJmCEarsx0xOSV4N7yhqUsbuQTB0

# GoodDelivery Configuration
GOODDELIVERY_FORM_URL=https://gooddelivery.ma/is-admin/inc/ramassage.php
GOODDELIVERY_API_BASE_URL=https://api.gooddelivery.com/api/v1
GOODDELIVERY_API_KEY=85e98bb0051601102905a0cea35139cf
GOODDELIVERY_SECRET_KEY=4533f2f48c8e642baf0fd350cbdb645a

# Youdel Configuration
YOUDEL_API_BASE_URL=https://clients.youdel.ma
YOUDEL_API_KEY=e3fe25-cefda5-bb9c30-30a73d-17ea6f
YOUDEL_API_ID=62
```

### Variables Importantes

- **`COLIVRY_ACCESS_TOKEN`** : **REQUIS** - Token d'authentification Colivry
- **`GOODDELIVERY_FORM_URL`** : URL du formulaire de création de ramassage (requis pour GoodDelivery)
- **`YOUDEL_API_KEY`** : Clé API Youdel (requis pour Youdel)
- **`YOUDEL_API_ID`** : ID API Youdel (requis pour Youdel)
- **`client`** dans `mapToGoodDeliveryForm()` : ID client GoodDelivery (actuellement hardcodé à `287`)

---

## Démarrage

### 1. Installation

```bash
cd /home/axh/Music/tester
npm install
```

### 2. Configuration

Créer `.env` à la racine avec les tokens et URLs.

### 3. Lancement

```bash
cd backend
npm start
```

Le serveur démarre sur `http://localhost:4000`

### 4. Accès Interface

Ouvrir `http://localhost:4000/monitor.html` dans le navigateur.

---

## Workflow Complet

### Synchronisation Manuelle

1. **Ouvrir** `monitor.html`
2. **Vérifier** la configuration (token Colivry présent, agence configurée)
3. **Sélectionner** l'agence (GoodDelivery ou Youdel) dans le menu déroulant
4. **Cliquer** sur "Bons de sortie → Créer colis"
5. **Observer** les logs en temps réel
6. **Vérifier** les métriques (succès/échecs)

### Synchronisation Automatique (Webhook)

1. **Configurer** le webhook dans GoodDelivery :
   - URL : `http://votre-serveur.com:4000/webhook/gooddelivery`
   - Méthode : POST
   - Format : JSON

2. **Quand un statut change** dans GoodDelivery :
   - GoodDelivery envoie le webhook
   - Le backend mappe le statut
   - Colivry est mis à jour automatiquement

---

## Points d'Attention

### 1. Format des Données

- **Product et Qty** : Doivent être préfixés par une virgule (`,product` → `%2Cproduct`)
- **Action** : Toujours `addramassage` pour créer un ramassage
- **Client ID** : Actuellement hardcodé à `287` (à rendre configurable)

### 2. Gestion des Erreurs

- Les erreurs individuelles n'arrêtent pas la sync complète
- Chaque order est traité indépendamment
- Les échecs sont comptabilisés et loggés

### 3. Performance

- Traitement séquentiel (un order à la fois)
- Timeout de 15 secondes par requête GoodDelivery
- Pas de limite de vouchers (utilise la pagination Colivry)

### 4. Monitoring

- Les runs sont conservés en mémoire (max 100)
- Auto-nettoyage des runs "running" de plus de 5 minutes
- Logs conservés dans l'interface (max 200 entrées)

---

## Améliorations Futures

1. **Client ID dynamique** : Extraire depuis les données Colivry
2. **Traitement parallèle** : Envoyer plusieurs orders simultanément
3. **Retry automatique** : Réessayer les échecs
4. **Base de données** : Persister les runs et logs
5. **Scheduling** : Sync automatique périodique (cron)
6. **Multi-produits** : Gérer les orders avec plusieurs produits

---

## Support

Pour toute question ou problème :
1. Vérifier les logs dans la console serveur Node.js
2. Vérifier les logs dans l'interface `monitor.html`
3. Vérifier les fichiers de configuration (`.env`)
4. Consulter la documentation API Colivry et GoodDelivery

