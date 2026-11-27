# 🏝️ Sitios de Gran Canaria — ¿A dónde vamos?

Web para votar los sitios más bonitos de Gran Canaria antes de un viaje con amigos.
Cada persona vota "¡Quiero ir!" o "Paso" (un voto por persona y sitio) y hay un **ranking en directo**.

**En vivo:** https://sitios-canarias.pages.dev

- **Frontend:** React + Vite + Tailwind CSS v4
- **Backend:** Cloudflare Pages Functions
- **Base de datos:** Cloudflare D1 (SQLite)

## 🚀 Desarrollo local

```bash
npm install
npm run dev            # solo frontend (la API dará "modo local")
```

Para probar también la API + D1 en local:

```bash
npm run build
npx wrangler d1 execute sitios-canarias --local --file=./schema.sql
npx wrangler pages dev dist --d1 DB=sitios-canarias
```

## ☁️ Deploy en Cloudflare Pages + D1

1. **Crea la base de datos D1:**
   ```bash
   npx wrangler d1 create sitios-canarias
   ```
   Copia el `database_id` que te devuelve y pégalo en `wrangler.toml`.

2. **Crea las tablas** (local y remoto):
   ```bash
   npx wrangler d1 execute sitios-canarias --file=./schema.sql            # remoto
   npx wrangler d1 execute sitios-canarias --local --file=./schema.sql    # local
   ```

3. **Despliega:**
   ```bash
   npm run deploy        # = vite build + wrangler pages deploy dist
   ```
   La primera vez te pedirá crear el proyecto de Pages y hacer login.

4. **Vincula la D1 al proyecto de Pages** (si no lo hace `wrangler.toml` solo):
   en el dashboard de Cloudflare → tu proyecto Pages → *Settings → Functions → D1 database bindings*
   → variable `DB` = `sitios-canarias`. Hazlo para *Production* y *Preview*.

> Alternativa por Git: conecta el repo en el dashboard de Cloudflare Pages con
> build command `npm run build` y output `dist`, y añade el binding D1 `DB` en Settings.

## ➕ Añadir o editar sitios

Todo está en [`src/data/places.js`](src/data/places.js). Cada sitio:

```js
{
  id: 'slug-unico',
  name: 'Nombre',
  zone: 'Municipio',
  category: 'top' | 'secret' | 'nature' | 'town' | 'beach',
  tags: ['etiqueta1', 'etiqueta2'],
  short: 'Frase corta para la tarjeta.',
  description: 'Texto largo del modal.',
  image: 'https://...jpg',      // foto (recomendado: Wikimedia Commons)
  video: null,                  // o el ID de un vídeo de YouTube, p.ej. 'dQw4w9WgXcQ'
  maps: 'https://maps.google.com/?q=...',
}
```

Para poner un **vídeo**, coge el ID de YouTube (lo que va después de `v=`) y ponlo en `video`.

## 🗳️ Cómo funciona el "un voto por persona"

Cada navegador genera un `voterId` anónimo (UUID en `localStorage`). La tabla `votes`
tiene clave primaria `(voter_id, place_id)`, así que sólo cuenta un voto por persona y
sitio; volver a votar lo actualiza y volver a pulsar lo quita. Es simple y suficiente
para un grupo de amigos (no es un sistema anti-fraude serio).
