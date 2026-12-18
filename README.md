# Pluggtracker

En lugn, fokuserad pluggtracker (stämpelkort) för kurser, veckomål, statistik och gemensamma plugggrupper med kompisar. Byggd som en lättviktig statisk webbapp (ingen byggprocess) som hostas gratis på **GitHub Pages** med **Supabase** som molndatabas.

## Funktioner
- **Vecka:** Egen live-timer, veckomål och tentanedräkning per kurs + smart "Glömde pausa?"-klippning, manuell tidsjustering och automatiskt veckobyte varje måndag kl. 00:00.
- **Kompisar:** Skapa plugggrupper med klickbar inbjudningskod och 1-klicks delningsknapp, se vem som pluggar live just nu och veckans topplista. Varje person kan välja om kursnamn ska visas eller bara total pluggtid.
- **Statistik, Veckor & Avslutade:** Veckosnitt, mål-streak, fördelning per veckodag och klockslag samt kurshistorik.
- **Offline/lokalt först:** Funkar direkt i webbläsaren (`localStorage`) även innan Supabase kopplats in.

---

## Kom igång med molnsynk & kompisgrupper (Supabase – gratis)

1. Skapa ett gratis konto och nytt projekt på [supabase.com](https://supabase.com).
2. Öppna **SQL Editor → New query**, klistra in hela [supabase/schema.sql](supabase/schema.sql) och klicka **Run**.
3. Under **Authentication → Providers → Email**:
   - Vill du att kompisar ska komma in direkt utan bekräftelsemejl kan du slå av **Confirm email**.
4. Gå till **Project Settings → API** och kopiera:
   - **Project URL**
   - **anon public** key
5. Klistra in dem i `config.js`:
   ```js
   export const SUPABASE_URL = 'https://ditt-projekt.supabase.co';
   export const SUPABASE_ANON_KEY = 'din-anon-nyckel';
   ```
6. Pusha till GitHub så uppdateras sidan på GitHub Pages!

## Publicera på GitHub Pages

1. Skapa ett publikt repo `pluggtracker` på GitHub (t.ex. `https://github.com/Le0325/pluggtracker`).
2. Pusha mappen `C:\Users\Leo\Git\pluggtracker` till `main`.
3. Gå till repots **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `/ (root)`**.
4. Din sida blir live på `https://le0325.github.io/pluggtracker/`.

## Jobba vidare på flera datorer (PC & laptop)

```powershell
# Första gången på andra datorn:
git clone https://github.com/Le0325/pluggtracker.git C:\Users\Leo\Git\pluggtracker

# Innan du börjar jobba:
git pull

# När du är klar:
git add -A
git commit -m "Beskrivning av ändring"
git push
```
