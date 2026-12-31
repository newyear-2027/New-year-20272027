# New Year 2027 — Live Countdown

Application React + Vite + Supabase Realtime. Le compte à rebours est calculé à partir d'une date serveur partagée (`target_at`) et les changements d'état sont diffusés par Postgres Changes.

## 1. Prérequis
- Node.js 20+
- Un projet Supabase
- Un hébergeur statique (Vercel, Netlify ou Cloudflare Pages)

## 2. Installation locale
```bash
npm install
cp .env.example .env
```
Renseigne `.env` avec l'URL du projet Supabase et la clé `anon` publique. Ne mets JAMAIS la clé `service_role` dans le navigateur.

## 3. Préparer Supabase
1. Ouvre **SQL Editor** dans le tableau de bord Supabase.
2. Exécute tout le fichier `supabase/schema.sql`.
3. Dans **Authentication → Users**, crée un utilisateur administrateur avec une adresse e-mail et un mot de passe solide. Désactive les inscriptions publiques si elles ne sont pas nécessaires.
4. Copie l'UUID de cet utilisateur.
5. Dans SQL Editor, exécute :
   ```sql
   insert into public.admin_users(user_id)
   values ('COLLE_ICI_UUID_ADMIN');
   ```
6. Dans **Project Settings → API**, copie Project URL et la clé `anon` publique dans `.env`.

L'admin panel vérifie le compte côté client pour l'affichage, mais chaque opération sensible est aussi contrôlée dans les fonctions SQL par `auth.uid()` et la table `admin_users`. Les visiteurs ne peuvent pas écrire directement dans `countdown_state`.

## 4. Lancer
```bash
npm run dev
```
Puis ouvre l'adresse locale indiquée par Vite. Pour tester la synchronisation, ouvre le site dans plusieurs navigateurs/appareils connectés au même projet Supabase.

## 5. Déployer
```bash
npm run build
```
Déploie le dossier `dist/` sur Vercel, Netlify ou Cloudflare Pages et ajoute les deux variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les variables d'environnement de l'hébergeur.

## Fonctionnement / limites à connaître
- La date officielle est `2027-01-01 00:00:00 Europe/Paris` (heure d'hiver, UTC+1).
- La date cible partagée et les actions admin sont stockées côté serveur. Les navigateurs reçoivent les changements via Supabase Realtime.
- Les visiteurs arrivant en cours de séquence calculent le temps restant à partir de la même date cible.
- Le nombre de visiteurs est une présence Realtime, approximative et limitée au canal actif.
- Les sons nécessitent un clic préalable de l'utilisateur, conformément aux règles des navigateurs.
- La séquence visuelle est synchronisée sur le temps restant, mais chaque navigateur effectue son rendu localement ; les animations ne peuvent pas être garanties à la milliseconde près sur des appareils différents.
- Pour une exploitation publique, configure aussi les restrictions de domaine, les limites d'authentification, les sauvegardes Supabase et un domaine HTTPS.
- Le champ de date personnalisée dans l'interface est interprété avec l'offset Europe/Paris d'hiver (+01:00), adapté à la période du Nouvel An. Pour des dates d'été, utilise une heure convertie en ISO avec le bon offset ou améliore le sélecteur avec une bibliothèque timezone-aware.
