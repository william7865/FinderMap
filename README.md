# Restaurant Finder 🍽️

Une application web moderne et performante pour découvrir des restaurants sur une carte interactive, utilisant OpenStreetMap (Overpass API) et Foursquare Places API pour un enrichissement des données.

![Stack](https://img.shields.io/badge/Next.js-14-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## 🎯 Fonctionnalités

### Carte Interactive
- **Affichage Leaflet** : Carte OpenStreetMap fluide et responsive
- **Clustering intelligent** : Regroupement automatique des marqueurs
- **Synchronisation bidirectionnelle** : Hover sur la liste → highlight sur la carte
- **Marqueurs personnalisés** : Design unique avec animations

### Recherche & Filtres Avancés
- ⭐ **Note minimale** : Filtrer par rating (0-10)
- 🔢 **Nombre d'avis** : Minimum de reviews requis
- 💶 **Niveau de prix** : 1-4 symboles €
- 🍽️ **Type de cuisine** : Français, Italien, Asiatique, etc.
- 🕒 **Ouvert maintenant** : Afficher uniquement les lieux ouverts
- 📏 **Distance maximale** : Rayon de recherche personnalisable

### Enrichissement des Données
- **Base OSM** : Récupération via Overpass API (gratuit, illimité)
- **Enrichissement Foursquare** : Notes, photos, horaires, catégories
- **Cache intelligent** : 10 minutes pour réduire les appels API
- **Fallback gracieux** : Fonctionne même si Foursquare est indisponible

### Gestion des Favoris
- 💾 Sauvegarde en base PostgreSQL
- ❤️ Toggle favori avec feedback visuel
- 📱 Persistance entre sessions

## 🏗️ Architecture

```
restaurant-finder/
├── app/
│   ├── api/                    # API Routes (Next.js)
│   │   ├── osm/overpass/       # Récupération OSM
│   │   ├── places/enrich/      # Enrichissement Foursquare
│   │   └── favorites/          # CRUD favoris
│   ├── layout.tsx              # Layout principal
│   ├── page.tsx                # Page principale
│   └── globals.css             # Styles globaux
├── components/
│   ├── MapComponent.tsx        # Carte Leaflet + clustering
│   ├── FilterPanel.tsx         # Panneau de filtres
│   ├── PlaceList.tsx           # Liste des restaurants
│   └── PlaceDetail.tsx         # Modal détails
├── lib/
│   ├── overpass.ts             # Utilitaire Overpass API
│   ├── foursquare.ts           # Utilitaire Foursquare API
│   ├── cache.ts                # Gestion cache (Memory + Redis)
│   ├── scoring.ts              # Filtrage, tri, calculs
│   └── db/
│       ├── schema.ts           # Schéma Drizzle ORM
│       └── index.ts            # Connexion DB
├── types/
│   └── index.ts                # Définitions TypeScript
└── [config files]              # Next.js, TypeScript, Tailwind
```

## 🚀 Installation

### Prérequis
- Node.js 18+
- PostgreSQL (ou compte Supabase)
- Clé API Foursquare (gratuite)

### 1. Cloner et installer

```bash
git clone <votre-repo>
cd restaurant-finder
npm install
```

### 2. Configuration des variables d'environnement

Créer un fichier `.env.local` :

```env
# Database (Supabase ou PostgreSQL local)
DATABASE_URL=postgresql://user:password@localhost:5432/restaurant_finder
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx

# Foursquare API (Obtenir sur https://location.foursquare.com/)
FOURSQUARE_API_KEY=fsq_xxxxx

# Cache Redis (Optionnel - Upstash)
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=xxx

# Configuration de la carte (par défaut : Paris)
NEXT_PUBLIC_DEFAULT_LAT=48.8566
NEXT_PUBLIC_DEFAULT_LNG=2.3522
NEXT_PUBLIC_DEFAULT_ZOOM=13
```

### 3. Setup de la base de données

```bash
# Créer les tables
npm run db:push

# (Optionnel) Ouvrir Drizzle Studio
npm run db:studio
```

### 4. Lancer en développement

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000)

## 📊 Schéma de Base de Données

### Table `favorites`
```sql
CREATE TABLE favorites (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  place_id VARCHAR(100) NOT NULL,  -- OSM ID
  fsq_id VARCHAR(100),              -- Foursquare ID
  name VARCHAR(255) NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  metadata JSONB NOT NULL,          -- PlaceCard complet
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Table `place_mappings` (Cache de matching)
```sql
CREATE TABLE place_mappings (
  id SERIAL PRIMARY KEY,
  osm_id VARCHAR(100) UNIQUE NOT NULL,
  fsq_id VARCHAR(100) NOT NULL,
  confidence REAL NOT NULL,         -- Score 0-1
  last_verified TIMESTAMP DEFAULT NOW(),
  metadata JSONB
);
```

## 🔌 APIs Utilisées

### Overpass API (OpenStreetMap)
- **Endpoint** : `https://overpass-api.de/api/interpreter`
- **Requête type** :
```overpass
[out:json][timeout:25];
(
  node[amenity~"restaurant|cafe|bar"](bbox);
  way[amenity~"restaurant|cafe|bar"](bbox);
  relation[amenity~"restaurant|cafe|bar"](bbox);
);
out center tags;
```
- **Rate limiting** : Respectez les [Overpass guidelines](https://wiki.openstreetmap.org/wiki/Overpass_API)
- **Timeouts** : Réduire bbox si timeout 504

### Foursquare Places API
- **Endpoint** : `https://api.foursquare.com/v3/places`
- **Documentation** : [Foursquare Developer](https://location.foursquare.com/developer/)
- **Champs utilisés** :
  - `fsq_id`, `name`, `geocodes`, `location`
  - `rating`, `stats`, `popularity`, `price`
  - `categories`, `hours`, `photos`
- **Rate limits** : 
  - Tier gratuit : 50 appels/jour
  - Enrichissement limité à 20 restaurants max par requête

## 🎨 Design System

### Palette de Couleurs
```css
--color-primary: #2c5530        /* Vert forêt */
--color-accent: #d4a574         /* Or doux */
--color-background: #faf8f4     /* Crème */
--color-text: #2a2520           /* Brun foncé */
```

### Typographie
- **Display** : Playfair Display (serif, titres)
- **Body** : Inter (sans-serif, texte)

### Animations
- Fade-in, slide-up pour les modales
- Pulse pour les marqueurs actifs
- Shimmer pour les skeletons

## 🧪 Exemples d'Utilisation des APIs

### 1. Récupérer des restaurants (Overpass)

```typescript
// GET /api/osm/overpass?bbox=2.25,48.81,2.42,48.90&zoom=13

const response = await fetch(
  `/api/osm/overpass?bbox=${minLon},${minLat},${maxLon},${maxLat}&zoom=${zoom}`
);
const data = await response.json();
// data.places: PlaceBase[]
// data.count: number
// data.cached: boolean
```

### 2. Enrichir avec Foursquare

```typescript
// POST /api/places/enrich

const response = await fetch('/api/places/enrich', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    places: [
      { id: 'node/123', name: 'Café de Flore', lat: 48.85, lon: 2.33, tags: {}, source: 'osm' }
    ]
  })
});
const data = await response.json();
// data.places: PlaceCard[]
// data.enrichedCount: number
// data.failedCount: number
```

### 3. Gérer les favoris

```typescript
// GET /api/favorites
const favorites = await fetch('/api/favorites').then(r => r.json());

// POST /api/favorites
await fetch('/api/favorites', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ place: { id: 'node/123', name: 'Restaurant', ... } })
});

// DELETE /api/favorites
await fetch('/api/favorites', {
  method: 'DELETE',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ placeId: 'node/123' })
});
```

## ⚡ Optimisations

### Cache
- **In-memory** : Cache JavaScript pour dev/petite échelle
- **Redis** : Upstash Redis pour production
- **TTL** : 10 minutes pour Overpass, évite requêtes inutiles

### Performance
- **Clustering** : MarkerCluster pour grandes quantités
- **Debounce** : 500ms sur les changements de bounds
- **Batch enrichment** : Maximum 3 requêtes Foursquare concurrentes
- **Lazy loading** : MapComponent chargé dynamiquement (SSR skip)

### Rate Limiting
- Overpass : Queries optimisées, timeout configuré
- Foursquare : Batch processing avec delays
- Cache pour éviter re-fetching

## 🚢 Déploiement

### Vercel (Recommandé)

```bash
# Installer Vercel CLI
npm i -g vercel

# Déployer
vercel

# Variables d'environnement à configurer sur Vercel :
# - DATABASE_URL
# - FOURSQUARE_API_KEY
# - UPSTASH_REDIS_REST_URL (optionnel)
# - UPSTASH_REDIS_REST_TOKEN (optionnel)
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## 🔐 Sécurité & Bonnes Pratiques

1. **API Keys** : Toujours en variables d'environnement, jamais côté client
2. **Rate Limiting** : Implémenter un throttle pour éviter l'abus
3. **Validation** : Zod pour valider tous les inputs API
4. **CORS** : Configuré pour accepter uniquement votre domaine
5. **SQL Injection** : Drizzle ORM protège automatiquement

## 🐛 Debugging

### Overpass API timeout
```typescript
// Réduire la zone de recherche si isBBoxTooLarge() retourne true
if (isBBoxTooLarge(bbox)) {
  // Zoom in ou diviser en plusieurs requêtes
}
```

### Foursquare rate limit
```typescript
// Vérifier les headers de réponse
response.headers.get('x-ratelimit-remaining')
response.headers.get('x-ratelimit-reset')
```

### Cache debugging
```typescript
import { getCacheStats } from '@/lib/cache';
const stats = getCacheStats();
console.log('Memory cache size:', stats.memorySize);
console.log('Redis available:', stats.redisAvailable);
```

## 📝 TODO / Améliorations Futures

- [ ] Authentification utilisateur (NextAuth, Clerk)
- [ ] Export des favoris (CSV, JSON)
- [ ] Partage de listes de restaurants
- [ ] Mode hors-ligne (Service Worker)
- [ ] Traductions i18n
- [ ] Tests E2E (Playwright)
- [ ] Analytics (Posthog, Plausible)
- [ ] PWA support

## 🤝 Contribution

Les contributions sont bienvenues ! N'hésitez pas à ouvrir une issue ou PR.

## 📄 Licence

MIT License - voir [LICENSE](LICENSE)

## 👨‍💻 Auteur

Créé avec ❤️ par [Votre Nom]

---

**Note** : Cette application utilise des données OpenStreetMap (© OpenStreetMap contributors) et Foursquare. Respectez leurs conditions d'utilisation respectives.
