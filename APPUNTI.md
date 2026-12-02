# EPOCHE – appunti (aggiornato 2026-12-02, notte)

## Cos'è
Sito concept per il portfolio di Fra. Dimora storica inventata "Epoche" sulla piazza del borgo
inventato **Castelvento** (Marche, verificato: non esiste). In pagina c'è sempre "Progetto concept".
Idea: stessa piazza, stessa inquadratura, scrollando si attraversano 2000 anni
(Roma 125 → Medioevo 1250 → Rinascimento 1500 → 1962 → Oggi 2026 + "Prenota"). Obiettivo: livello Awwwards.

## Stato
- [x] 5 immagini chiave (Gemini) in `sorgenti/`, copiate in `assets/img/`
- [x] Motore scroll: index.html, css/style.css, js/main.js (GSAP + ScrollTrigger + Lenis da CDN).
      Contatore anni a contachilometri, didascalie, linea del tempo, lente del tempo (solo desktop),
      finale "Prenota", badge concept, mobile, prefers-reduced-motion.
- [x] 4 clip Kling (Kling 4.0, Keyframes primo+ultimo, 1080p, 5 s, 75 crediti l'una, scaricate con
      "Remove Watermark" ufficiale). Originali in `clip/`. Crediti rimasti: 521 (piano Standard).
- [x] Fotogrammi in `assets/seq/1..4/` con `sh tools/estrai.sh clip/<file>.mp4 <n>`
      (1 su 2, 1280px webp q66, ~5,5 MB a clip, ~22 MB totali). Il sito sfuma tra fotogrammi vicini.
      Le sequenze si usano solo su schermi > 720px; su telefono restano le dissolvenze.
- [ ] Da far vedere a Fra e decidere

## Decisioni aperte
- Testi delle epoche e del finale = BOZZA mia (es. "Nove stanze", "palazzo diventa scuola"): rivedere con Fra.
- Piccoli difetti clip (non rifatte per non spendere crediti): clip 1 figure "fantasma" a metà;
  clip 2 la trasformazione avviene nella prima metà; clip 4 persiane verdi per un attimo.
- Peso ~22 MB: valutare versione più leggera (960px) o caricamento più furbo.
- Da fare: loader clessidra di particelle, suono d'ambiente per epoca (CC0, spento di default),
  favicon, performance, accessibilità, pagina caso studio nel sito di Fra.
- La cartella `.playwright-mcp/` contiene solo catture di prova: si può cancellare.

## Come provarlo
`npx http-server -p 5174 -c-1` nella cartella del progetto, poi http://localhost:5174
(il server di Python perde le immagini, non usarlo).

## Licenze
Immagini Gemini e video Kling: licenza confermata in sito-francescopierf/docs/LICENZE.md.
Librerie: GSAP, Lenis (gratuite). Suoni: solo CC0, da segnare.
