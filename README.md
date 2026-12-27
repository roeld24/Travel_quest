# My Travel Quest

App personale per esplorare il mondo: un catalogo di luoghi, esperienze e piatti tipici già popolato da fonti aperte.

## Come funziona

- `src/` contiene il sito in React e TypeScript, pubblicato su GitHub Pages.
- `pipeline/` costruisce il catalogo da Wikivoyage, Wikidata, OpenStreetMap e GeoNames e lo salva in file JSON.
- `.github/workflows/publish.yml` esegue i test, compila e pubblica a ogni push su `main`. Il 3 di ogni mese ricostruisce il catalogo.

Il catalogo non sta nella cronologia del codice: si trova nella release `catalog` del repository.

## Attivare la pubblicazione

In **Settings → Pages**, alla voce **Source**, scegli **GitHub Actions**. Serve una volta sola.

Per ricostruire il catalogo quando vuoi: **Actions → Pubblica il sito → Run workflow**, con «Ricostruisci il catalogo mondiale» attivo.

## Dati personali e Supabase

Preferiti, visite, anni dei viaggi, link di Google Drive e luoghi aggiunti a mano si salvano prima sul dispositivo e poi, dopo l'accesso, su Supabase. Senza Supabase il sito funziona lo stesso, ma i dati restano su quel dispositivo.

1. In **SQL Editor** esegui il contenuto di `supabase/schema.sql`. Si può ripetere senza perdere dati.
2. In **Authentication → URL Configuration** imposta come **Site URL** `https://roeld24.github.io/Travel_quest/`.
3. Scrivi in `src/config.ts` l'indirizzo del progetto e la chiave `sb_publishable_…`. La chiave segreta e la password del database non vanno mai inserite qui.
4. In **Authentication → Sign In / Providers → Email** disattiva **Confirm email**. Il servizio email gratuito scrive solo ai membri del progetto, quindi le altre persone non riceverebbero la conferma.
5. Quando tutte le persone hanno creato l'account, disattiva **Allow new users to sign up** nella stessa pagina.

Si accede con email e password, oppure con un link via email per i membri del progetto Supabase. Ognuno vede solo i propri dati.

Da **Impostazioni** si possono esportare i dati in JSON o CSV e importare un backup JSON.

## Lavorare in locale

```bash
npm install
bash pipeline/run.sh /tmp/data public/catalog /tmp/wikidata   # la prima volta scarica circa 200 MB e dura circa un'ora
npm run dev
```

Controlli: `npm test`, `npm run typecheck`, `python3 -m unittest discover -s pipeline -p "test_*.py"`.

## Fonti e licenze

Testi di Wikivoyage (CC BY-SA 4.0), dati di Wikidata (CC0) e GeoNames (CC BY 4.0), spiagge di OpenStreetMap (ODbL), foto di Wikimedia Commons con la licenza indicata nella pagina di ogni immagine, mappe di OpenFreeMap con dati OpenStreetMap (ODbL).
