# Guide de Déploiement - Restaurant Finder

Ce guide détaille les étapes pour déployer Restaurant Finder en production.

## 🚀 Déploiement sur Vercel (Recommandé)

### Prérequis
1. Compte Vercel (gratuit)
2. Compte Supabase (gratuit) ou PostgreSQL hébergé
3. Clé API Foursquare
4. (Optionnel) Compte Upstash Redis

### Étapes

#### 1. Préparer la base de données

**Option A : Supabase (Recommandé)**

1. Créer un projet sur [supabase.com](https://supabase.com)
2. Obtenir l'URL de connexion :
   - Aller dans Settings → Database
   - Copier la "Connection string" (mode "Transaction")
   - Format : `postgresql://postgres:qwR6m1EcvwD2ikIL@db.xlfwkwahqmvirqchwbwd.supabase.co:5432/postgres`

3. Créer les tables :
```bash
# Localement, avec DATABASE_URL configuré
npm run db:push
```

Ou exécuter directement dans Supabase SQL Editor :
```sql
CREATE TABLE favorites (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  place_id VARCHAR(100) NOT NULL,
  fsq_id VARCHAR(100),
  name VARCHAR(255) NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  metadata JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE place_mappings (
  id SERIAL PRIMARY KEY,
  osm_id VARCHAR(100) UNIQUE NOT NULL,
  fsq_id VARCHAR(100) NOT NULL,
  confidence REAL NOT NULL,
  last_verified TIMESTAMP DEFAULT NOW(),
  metadata JSONB
);

CREATE TABLE cache (
  id SERIAL PRIMARY KEY,
  key VARCHAR(500) UNIQUE NOT NULL,
  value JSONB NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_favorites_user_id ON favorites(user_id);
CREATE INDEX idx_favorites_place_id ON favorites(place_id);
CREATE INDEX idx_place_mappings_osm_id ON place_mappings(osm_id);
CREATE INDEX idx_cache_key ON cache(key);
CREATE INDEX idx_cache_expires_at ON cache(expires_at);
```

**Option B : PostgreSQL hébergé**
- Heroku Postgres
- Railway
- Render
- AWS RDS

#### 2. Obtenir une clé Foursquare

1. Créer un compte sur [Foursquare Developer](https://location.foursquare.com/)
2. Créer un nouveau projet
3. Copier la clé API (commence par `fsq_`)
4. **Tier gratuit** : 50 appels/jour (suffisant pour un MVP)

#### 3. (Optionnel) Setup Redis avec Upstash

1. Créer un compte sur [upstash.com](https://upstash.com)
2. Créer une nouvelle base Redis
3. Copier :
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

**Note** : Sans Redis, l'app utilisera le cache in-memory (fonctionne bien en dev/petit traffic).

#### 4. Déployer sur Vercel

**Méthode 1 : Via Interface Web**

1. Push le code sur GitHub
2. Aller sur [vercel.com](https://vercel.com)
3. Cliquer "New Project"
4. Importer le repo GitHub
5. Configurer les variables d'environnement :

```
DATABASE_URL=postgresql://postgres:xxx@db.xxx.supabase.co:5432/postgres
FOURSQUARE_API_KEY=fsq_xxxxxxxxxxxxx
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io (optionnel)
UPSTASH_REDIS_REST_TOKEN=xxx (optionnel)
NEXT_PUBLIC_DEFAULT_LAT=48.8566
NEXT_PUBLIC_DEFAULT_LNG=2.3522
NEXT_PUBLIC_DEFAULT_ZOOM=13
```

6. Cliquer "Deploy"

**Méthode 2 : Via CLI**

```bash
# Installer Vercel CLI
npm i -g vercel

# Se connecter
vercel login

# Déployer
vercel

# Configurer les variables d'environnement
vercel env add DATABASE_URL
vercel env add FOURSQUARE_API_KEY
# ... etc

# Redéployer avec les nouvelles variables
vercel --prod
```

---

## 🐳 Déploiement avec Docker

### Dockerfile

Créer `Dockerfile` :
```dockerfile
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:18-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Variables d'environnement pour le build
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_DEFAULT_LAT
ARG NEXT_PUBLIC_DEFAULT_LNG
ARG NEXT_PUBLIC_DEFAULT_ZOOM

ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_DEFAULT_LAT=$NEXT_PUBLIC_DEFAULT_LAT
ENV NEXT_PUBLIC_DEFAULT_LNG=$NEXT_PUBLIC_DEFAULT_LNG
ENV NEXT_PUBLIC_DEFAULT_ZOOM=$NEXT_PUBLIC_DEFAULT_ZOOM

RUN npm run build

FROM node:18-alpine AS runner
WORKDIR /app

ENV NODE_ENV production

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
ENV PORT 3000

CMD ["node", "server.js"]
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - FOURSQUARE_API_KEY=${FOURSQUARE_API_KEY}
      - UPSTASH_REDIS_REST_URL=${UPSTASH_REDIS_REST_URL}
      - UPSTASH_REDIS_REST_TOKEN=${UPSTASH_REDIS_REST_TOKEN}
      - NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
      - NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
    depends_on:
      - db
  
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: restaurant_finder
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

volumes:
  postgres_data:
```

### Commandes

```bash
# Build
docker-compose build

# Run
docker-compose up -d

# Logs
docker-compose logs -f

# Stop
docker-compose down
```

---

## ☁️ Autres options de déploiement

### Railway

1. Connecter le repo GitHub
2. Ajouter un service PostgreSQL
3. Configurer les variables d'environnement
4. Deploy automatique

### Netlify

Similar à Vercel, mais peut nécessiter des ajustements pour les API routes.

### AWS (EC2 + RDS)

1. Créer une instance EC2 (Ubuntu)
2. Créer une base RDS PostgreSQL
3. Setup Docker ou Node.js sur EC2
4. Configurer un reverse proxy (Nginx)
5. Setup SSL avec Let's Encrypt

---

## 🔧 Configuration Post-Déploiement

### 1. Vérifier les logs

```bash
# Vercel CLI
vercel logs

# Docker
docker-compose logs -f app
```

### 2. Tester les endpoints

```bash
# Health check
curl https://your-app.vercel.app/api/osm/overpass?bbox=2.25,48.81,2.42,48.90

# Test enrichment
curl -X POST https://your-app.vercel.app/api/places/enrich \
  -H "Content-Type: application/json" \
  -d '{"places": []}'
```

### 3. Monitoring

**Vercel Analytics**
- Activé automatiquement
- Dashboard : vercel.com/dashboard/analytics

**Sentry (Erreurs)**
```bash
npm install @sentry/nextjs
npx @sentry/wizard -i nextjs
```

**Upstash Monitoring**
- Dashboard Redis pour voir les hits/misses

---

## ⚡ Optimisations Production

### 1. Activer le cache Redis

Si vous n'utilisez pas encore Redis, activez-le pour améliorer les performances :
- Moins d'appels API (Overpass, Foursquare)
- Partage du cache entre plusieurs instances

### 2. Rate Limiting

Ajouter un middleware pour limiter les requêtes :
```typescript
// middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const rateLimit = new Map();

export function middleware(request: NextRequest) {
  const ip = request.ip ?? 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxRequests = 30;

  const requestLog = rateLimit.get(ip) || [];
  const recentRequests = requestLog.filter((time: number) => now - time < windowMs);

  if (recentRequests.length >= maxRequests) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  recentRequests.push(now);
  rateLimit.set(ip, recentRequests);

  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
```

### 3. CDN pour les assets

Vercel le fait automatiquement. Pour d'autres hébergeurs, utiliser un CDN (Cloudflare, etc.)

### 4. Compression

Next.js compresse automatiquement. Vérifier que `compress: true` dans `next.config.js`.

---

## 🔒 Sécurité

### Variables d'environnement

- ✅ **Ne jamais commit** `.env.local` ou `.env`
- ✅ Utiliser des secrets Vercel/Railway
- ✅ Régénérer les clés API régulièrement

### HTTPS

- Vercel : Automatique
- Autre : Let's Encrypt avec Certbot

### CORS

Si vous ouvrez l'API publiquement, configurer CORS :
```typescript
// next.config.js
module.exports = {
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: 'https://your-domain.com' },
          { key: 'Access-Control-Allow-Methods', value: 'GET,POST,DELETE' },
        ],
      },
    ];
  },
};
```

---

## 📊 Monitoring & Analytics

### Uptime Monitoring
- [UptimeRobot](https://uptimerobot.com) (gratuit)
- [Pingdom](https://pingdom.com)

### Performance Monitoring
- Vercel Analytics (intégré)
- Google Lighthouse CI

### Error Tracking
- Sentry
- LogRocket

---

## 🆘 Troubleshooting

### Problème : API timeout

**Solution** :
- Augmenter le timeout dans `vercel.json` :
```json
{
  "functions": {
    "api/**/*.ts": {
      "maxDuration": 30
    }
  }
}
```

### Problème : Out of memory

**Solution** :
- Augmenter la RAM Vercel (plan Pro)
- Optimiser les queries (limiter le nombre de places enrichies)

### Problème : Rate limit Foursquare

**Solution** :
- Upgrader le plan Foursquare
- Implémenter un système de priorité (enrichir seulement les places visibles)
- Augmenter le cache TTL

---

## 📈 Scalabilité

Pour gérer un traffic important :

1. **Base de données** : Connection pooling (Supabase le fait automatiquement)
2. **Cache** : Migrer vers Redis (Upstash scale automatiquement)
3. **API calls** : Queue system (BullMQ + Redis) pour l'enrichissement
4. **CDN** : Cloudflare devant Vercel
5. **Load balancing** : Plusieurs régions Vercel

---

## 🎉 Checklist finale

Avant de mettre en production :

- [ ] Toutes les variables d'environnement configurées
- [ ] Base de données créée et tables migrées
- [ ] Tests des 3 endpoints principaux
- [ ] SSL/HTTPS actif
- [ ] Monitoring configuré
- [ ] Rate limiting implémenté
- [ ] Logs vérifiés
- [ ] Documentation à jour
- [ ] Backup de la base configuré (Supabase le fait automatiquement)
- [ ] Budget Foursquare API surveillé

---

Besoin d'aide ? Ouvrir une issue sur GitHub !
