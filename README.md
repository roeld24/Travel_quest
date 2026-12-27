# My Travel Quest

App personale per esplorare il mondo: un catalogo di luoghi, esperienze e piatti tipici già popolato da fonti aperte.

## Come funziona

- `src/` contiene il sito in React e TypeScript, pubblicato su GitHub Pages.
- `pipeline/` costruisce il catalogo da Wikivoyage, Wikidata e GeoNames e lo salva in file JSON.
- `.github/workflows/publish.yml` esegue i test, compila e pubblica a ogni push su `main`. Il 3 di ogni mese ricostruisce il catalogo.

Il catalogo non sta nella cronologia del codice: si trova nella release `catalog` del repository.

## Attivare la pubblicazione

In **Settings → Pages**, alla voce **Source**, scegli **GitHub Actions**. Serve una volta sola.

Per ricostruire il catalogo quando vuoi: **Actions → Pubblica il sito → Run workflow**, con «Ricostruisci il catalogo mondiale» attivo.

## Lavorare in locale

```bash
npm install
bash pipeline/run.sh /tmp/data public/catalog /tmp/wikidata   # la prima volta scarica circa 200 MB
npm run dev
```

Controlli: `npm test`, `npm run typecheck`, `python3 -m unittest discover -s pipeline -p "test_*.py"`.

## Fonti e licenze

Testi di Wikivoyage (CC BY-SA 4.0), dati di Wikidata (CC0) e GeoNames (CC BY 4.0), foto di Wikimedia Commons con la licenza indicata nella pagina di ogni immagine, mappe di OpenFreeMap con dati OpenStreetMap (ODbL).
