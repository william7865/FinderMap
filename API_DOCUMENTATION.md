# Documentation API - Restaurant Finder

## Vue d'ensemble

L'application expose 3 endpoints principaux :

1. **Overpass API** : Récupération des POI OpenStreetMap
2. **Places Enrichment** : Enrichissement via Foursquare
3. **Favorites** : CRUD des favoris utilisateur

---

## 1. GET `/api/osm/overpass`

Récupère les restaurants dans une zone géographique via Overpass API.

### Paramètres (Query String)

| Paramètre | Type   | Requis | Description                                    |
|-----------|--------|--------|------------------------------------------------|
| `bbox`    | string | Oui    | Format: `minLon,minLat,maxLon,maxLat`         |
| `zoom`    | number | Non    | Niveau de zoom (défaut: 13)                   |

### Exemple de requête

```bash
GET /api/osm/overpass?bbox=2.25,48.81,2.42,48.90&zoom=13
```

### Réponse (200 OK)

```json
{
  "places": [
    {
      "id": "node/123456789",
      "name": "Le Relais de l'Entrecôte",
      "lat": 48.8566,
      "lon": 2.3522,
      "tags": {
        "amenity": "restaurant",
        "cuisine": "french",
        "addr:street": "Rue Marbeuf",
        "addr:housenumber": "15",
        "phone": "+33 1 49 52 07 17",
        "website": "https://example.com"
      },
      "source": "osm"
    }
  ],
  "count": 1,
  "cached": false
}
```

### Erreurs possibles

| Code | Message                                                | Cause                           |
|------|--------------------------------------------------------|---------------------------------|
| 400  | `Missing bbox parameter`                               | Paramètre bbox absent           |
| 400  | `Search area too large. Please zoom in...`             | BBox > 50 km²                   |
| 429  | `Rate limit exceeded. Please try again in a moment.`   | Trop de requêtes Overpass       |
| 504  | `Query timeout. Try zooming in...`                     | Requête Overpass trop complexe  |

### Cache

- **TTL** : 10 minutes
- **Clé** : `overpass:minLat,minLon,maxLat,maxLon:zZoom` (arrondi à 2 décimales)
- **Backend** : In-memory ou Redis (si configuré)

### Notes techniques

- Filtre les lieux sans nom
- Extrait automatiquement les types de cuisine des tags OSM
- Gère les nodes, ways, et relations
- Timeout Overpass : 25 secondes

---

## 2. POST `/api/places/enrich`

Enrichit des lieux OSM avec des données Foursquare (rating, photos, horaires, etc.).

### Body (JSON)

```json
{
  "places": [
    {
      "id": "node/123456789",
      "name": "Le Relais de l'Entrecôte",
      "lat": 48.8566,
      "lon": 2.3522,
      "tags": { "amenity": "restaurant", "cuisine": "french" },
      "source": "osm"
    }
  ]
}
```

### Validation

- Maximum **50 places** par requête
- Chaque place doit avoir `id`, `name`, `lat`, `lon`, `tags`, `source`

### Réponse (200 OK)

```json
{
  "places": [
    {
      "id": "node/123456789",
      "fsqId": "4adcdaf8f964a520f52021e3",
      "name": "Le Relais de l'Entrecôte",
      "lat": 48.8566,
      "lon": 2.3522,
      "address": "15 Rue Marbeuf, 75008 Paris",
      "phone": "+33 1 49 52 07 17",
      "website": "https://example.com",
      "rating": 8.2,
      "ratingCount": 345,
      "popularity": 0.92,
      "priceLevel": 3,
      "categories": ["Français", "Steak House"],
      "primaryCategory": "French Restaurant",
      "isOpen": true,
      "hours": {
        "isOpen": true,
        "display": ["Lun-Dim: 12:00-23:00"]
      },
      "photos": [
        {
          "url": "https://fastly.4sqi.net/img/...",
          "width": 300,
          "height": 300,
          "source": "foursquare"
        }
      ],
      "source": "enriched",
      "lastEnriched": "2024-02-16T10:30:00.000Z"
    }
  ],
  "enrichedCount": 1,
  "failedCount": 0
}
```

### Erreurs possibles

| Code | Message                                  | Cause                             |
|------|------------------------------------------|-----------------------------------|
| 400  | `Invalid request body`                   | JSON mal formé ou validation Zod  |
| 429  | `Foursquare rate limit exceeded`         | Quota Foursquare dépassé          |
| 500  | `Foursquare API key not configured`      | FOURSQUARE_API_KEY manquant       |

### Algorithme de matching

1. **Recherche** : Foursquare Places Search dans un rayon de 100m
2. **Scoring** :
   - Similarité de nom : 60%
   - Distance : 30%
   - Catégorie : 10%
3. **Seuil** : Confidence > 0.7
4. **Fallback** : Si aucun match, retourne les données OSM de base

### Rate Limiting

- **Batch size** : Maximum 3 requêtes concurrentes
- **Delay** : 200ms entre chaque batch
- **Limit global** : 20 places enrichies par appel frontend (côté client)

---

## 3. GET `/api/favorites`

Liste tous les favoris de l'utilisateur.

### Headers

```
x-user-id: demo-user  (optionnel, défaut: demo-user)
```

### Réponse (200 OK)

```json
{
  "favorites": [
    {
      "id": 1,
      "userId": "demo-user",
      "placeId": "node/123456789",
      "fsqId": "4adcdaf8f964a520f52021e3",
      "name": "Le Relais de l'Entrecôte",
      "lat": 48.8566,
      "lon": 2.3522,
      "metadata": { /* PlaceCard complet */ },
      "createdAt": "2024-02-16T10:00:00.000Z"
    }
  ],
  "count": 1
}
```

---

## 4. POST `/api/favorites`

Ajoute un lieu aux favoris.

### Headers

```
x-user-id: demo-user  (optionnel)
```

### Body (JSON)

```json
{
  "place": {
    "id": "node/123456789",
    "fsqId": "4adcdaf8f964a520f52021e3",
    "name": "Le Relais de l'Entrecôte",
    "lat": 48.8566,
    "lon": 2.3522
    // Tous les autres champs de PlaceCard sont acceptés
  }
}
```

### Réponse (200 OK)

```json
{
  "favorite": {
    "id": 1,
    "userId": "demo-user",
    "placeId": "node/123456789",
    "fsqId": "4adcdaf8f964a520f52021e3",
    "name": "Le Relais de l'Entrecôte",
    "lat": 48.8566,
    "lon": 2.3522,
    "metadata": { /* ... */ },
    "createdAt": "2024-02-16T10:00:00.000Z"
  }
}
```

### Erreurs possibles

| Code | Message                        | Cause                             |
|------|--------------------------------|-----------------------------------|
| 400  | `Invalid request`              | Validation Zod échouée            |
| 409  | `Place already in favorites`   | Déjà présent                      |

---

## 5. DELETE `/api/favorites`

Supprime un lieu des favoris.

### Headers

```
x-user-id: demo-user  (optionnel)
```

### Body (JSON)

```json
{
  "placeId": "node/123456789"
}
```

### Réponse (200 OK)

```json
{
  "success": true
}
```

### Erreurs possibles

| Code | Message                | Cause                    |
|------|------------------------|--------------------------|
| 400  | `Invalid request`      | Validation Zod échouée   |
| 404  | `Favorite not found`   | PlaceId inexistant       |

---

## Types TypeScript

### PlaceBase (OSM)

```typescript
interface PlaceBase {
  id: string;           // Format: "node/123", "way/456"
  name: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
  source: 'osm';
}
```

### PlaceCard (Enrichi)

```typescript
interface PlaceCard {
  id: string;
  fsqId?: string;
  name: string;
  lat: number;
  lon: number;
  
  // Infos enrichies
  address?: string;
  phone?: string;
  website?: string;
  rating?: number;          // 0-10
  ratingCount?: number;
  popularity?: number;
  priceLevel?: number;      // 1-4
  
  categories: string[];
  primaryCategory?: string;
  
  isOpen?: boolean;
  hours?: OpeningHours;
  photos?: PlacePhoto[];
  
  distance?: number;        // Mètres
  source: 'osm' | 'enriched';
  lastEnriched?: string;    // ISO timestamp
}
```

---

## Exemples Curl

### 1. Récupérer des restaurants

```bash
curl -X GET "http://localhost:3000/api/osm/overpass?bbox=2.25,48.81,2.42,48.90&zoom=13"
```

### 2. Enrichir des lieux

```bash
curl -X POST http://localhost:3000/api/places/enrich \
  -H "Content-Type: application/json" \
  -d '{
    "places": [{
      "id": "node/123",
      "name": "Café de Flore",
      "lat": 48.8542,
      "lon": 2.3324,
      "tags": {"amenity": "restaurant"},
      "source": "osm"
    }]
  }'
```

### 3. Ajouter un favori

```bash
curl -X POST http://localhost:3000/api/favorites \
  -H "Content-Type: application/json" \
  -H "x-user-id: user123" \
  -d '{
    "place": {
      "id": "node/123",
      "name": "Café de Flore",
      "lat": 48.8542,
      "lon": 2.3324
    }
  }'
```

### 4. Lister les favoris

```bash
curl -X GET http://localhost:3000/api/favorites \
  -H "x-user-id: user123"
```

### 5. Supprimer un favori

```bash
curl -X DELETE http://localhost:3000/api/favorites \
  -H "Content-Type: application/json" \
  -H "x-user-id: user123" \
  -d '{"placeId": "node/123"}'
```

---

## Rate Limits & Quotas

### Overpass API
- **Limite** : Pas de limite stricte, mais respecter les bonnes pratiques
- **Timeout** : 25 secondes configuré
- **Recommandation** : Max 1 requête toutes les 500ms

### Foursquare API
- **Tier gratuit** : 50 appels/jour
- **Tier payant** : Plusieurs milliers selon plan
- **Stratégie** : Cache + enrichissement batch limité à 20 places

### Cache
- **Memory** : Illimité (limité par RAM)
- **Redis** : Selon plan Upstash (ex: 10,000 commandes/jour gratuit)

---

## Monitoring & Logs

### Logs disponibles

```typescript
// Backend logs (visible dans terminal/Vercel logs)
console.log('Querying Overpass API for bbox:', bbox);
console.log(`Enriching ${places.length} places...`);
console.log(`Enrichment complete: ${enrichedCount} enriched`);
```

### Erreurs à surveiller

1. **Overpass timeouts** → Réduire bbox ou augmenter timeout
2. **Foursquare 429** → Rate limit atteint, attendre reset
3. **Database errors** → Vérifier DATABASE_URL

---

## Sécurité

### Variables d'environnement

- `FOURSQUARE_API_KEY` : **Jamais** exposé côté client
- `DATABASE_URL` : **Jamais** exposé côté client
- Toutes les clés sont côté serveur uniquement

### Validation

- **Zod** pour tous les inputs API
- Protection contre injection SQL via Drizzle ORM
- Sanitization des paramètres bbox

### CORS

- Par défaut, Next.js permet uniquement same-origin
- Pour API publique, configurer dans `next.config.js`
