# Vuoro — Absence Recovery

Selaimessa toimiva minidemo siivousyrityksen työnjohtoon: mitä tehdään, kun siivooja ilmoittaa poissaolosta ja hänen päivänsä käynnit pitää jakaa uudelleen.

**Demo:** https://vuoro-absence-recovery.vercel.app (ei kirjautumista)

## Ratkaistu ongelma

Kun siivooja sairastuu, työnjohtajan pitää nopeasti selvittää, mitkä asiakaskäynnit jäävät ilman tekijää ja kuka voi ottaa ne vastaan. Sopivan tekijän pitää olla vapaana ja ehtiä paikalle edellisen keikan jälkeen. Hänellä pitää olla oikea osaaminen, eikä hän saa olla allerginen asiakkaan lemmikille. Myös työaikarajojen pitää pysyä kunnossa. Asiakkaan toiveet ja aiempi tuttuus kohteeseen ovat plussaa. Tämä tehdään usein muistin ja puhelimen varassa.

Vuoro tekee tästä yhden selkeän työnkulun:

1. **Viikkoaikataulu.** Työntekijät riveinä, käynnit lohkoina. Ongelmakohdat näkyvät heti.
2. **Poissaolon kirjaus.** Lomake näyttää jo ennen tallennusta, mitkä käynnit poissaolo koskee.
3. **Korvaussuunnitelma.** Jokaiselle käynnille ehdotetaan tekijää. Ehdokkaat on järjestetty, ja jokaisen kohdalla kerrotaan perustelut. Hylätyt ehdokkaat näytetään syineen ("tavoitettavissa vain klo 13 asti", "allerginen: koira").
4. **Hyväksyntä.** Työnjohtaja voi vaihtaa ehdokkaan tai jättää käynnin ratkaisematta. Sen jälkeen hän hyväksyy kaikki muutokset kerralla. Mikään käynti ei muutu ilman hyväksyntää.
5. **Muutoshistoria ja ilmoitukset.** Hyväksytyt muutokset tallentuvat historiaan. Työntekijöille ja asiakkaille lähtevät ilmoitukset on simuloitu.

**Poikkeustilanne:** joskus kelvollista korvaajaa ei ole. Silloin käynti jää punaisena **Unresolved**-tilaan (ratkaisematta) ja näkyy **Needs attention** -listassa. Näkymä kertoo selkokielellä, miksi kukaan ei käy.

## Kokeile näin

Yläpalkin musta **Demo scenarios** -valikko täyttää poissaololomakkeen valmiiksi kahdelle tilanteelle:

- **Annan torstain poissaolo.** Kaksi käyntiä jakautuu kahdelle eri tekijälle. Mika on asiakkaan toivoma sijainen. Sofia on käynyt kohteessa kerran aiemmin. Laura ei kelpaa, koska hänen saatavuutensa ei riitä. Yksi siivooja ei kelpaa lemmikkiallergian vuoksi.
- **Keskiviikon ikkunanpesu.** Sopivaa korvaajaa ei löydy, joten käynti jää ratkaisematta.

Tiedot tallentuvat selaimen `localStorage`en. **Restore demo data** -painike palauttaa alkuperäiset esimerkkitiedot. Kaikki henkilöt, asiakkaat ja osoitteet ovat kuvitteellisia.

## Tärkeimmät valinnat

- **Ratkaistava ongelma.** Valitsin poissaolon hoitamisen, koska se on työnjohdon yleisin ja kiireisin poikkeustilanne. Sairastuminen tulee yllättäen, käynnit ovat jo sovittuja, ja korvaaja pitää löytää nopeasti rikkomatta muiden aikataulua. Ongelma on rajattu mutta todellinen, ja siinä on luonnostaan sekä normaali työnkulku että poikkeus: joskus kukaan ei käy.
- **Tietorakenne päätettiin ensin, ja se on tärkein valinta.** Suunnittelin itse, mitä olioita järjestelmässä on ja miten ne liittyvät toisiinsa. Kymmenen erillistä kokoelmaa linkittyy toisiinsa ID:llä: asiakas (Customer), kohde (Property), työntekijä (Employee), toistuva sopimus (RecurringAgreement), käynti (Appointment), työaikamerkintä (WorkTimeEntry), poissaolo (Absence), korvauskierros (Recovery), aikataulumuutos (ScheduleChange) ja ilmoitus (Notification). Kaikki ovat yhdessä versioidussa dokumentissa. Tallennetaan vain faktat. Käynnin tila, loppuaika, matkat, tauot, ehdokkaiden pisteet ja työaikasummat johdetaan niistä aina uudelleen, joten tallennettu tieto ei voi olla ristiriidassa itsensä kanssa. Hyväksytyt muutokset säilyttävät muuttumattoman kuvan ennen- ja jälkeen-tilasta, ja hyväksyntä tekee yhden yhtenäisen tallennuksen. Muu toteutus rakentuu tämän päälle.
- **Moniagenttinen työtapa aikataulun vuoksi.** Pystyin käyttämään projektiin noin 11 tuntia. Siksi jaoin toteutuksen useille rinnakkain työskenteleville tekoälyagenteille. Itse tein tuotepäätökset, tietomallin ja vaiheistuksen, ja tarkistin agenttien tuotokset testejä vasten. Kirjoitetut vaatimukset (`brief.md`, `TECHNICAL_SPEC.md`, `IMPLEMENTATION_PLAN.md`) ja kattavat testit pitivät agenttien työn linjassa.
- **Vain selain, ei taustapalvelua.** Demo on helppo kokeilla eikä sisällä oikeita järjestelmäyhteyksiä tai henkilötietoja. Tekniikkana Vite, React 19, TypeScript (strict), Tailwind CSS ja shadcn/ui.
- **Puhdas, deterministinen aikataulumoottori** (`src/domain`). Se ei riipu Reactista, DOMista eikä tallennuksesta, joten se on helppo testata.
- **Ensin ehdottomat rajoitteet, sitten pisteytys.** Ehdokas, joka ei täytä rajoitteita (saatavuus, päällekkäisyys, matka-aika, tauot, osaaminen, allergiat, työaikarajat), karsitaan ennen pisteytystä. Korkea pistemäärä ei tee mahdottomasta ehdokkaasta kelvollista. Pisteytyksessä painavat asiakkaan toive, tuttuus ja lisämatka.
- **Koko suunnitelma tarkistetaan yhdessä.** Jos sama ihminen saisi kaksi päällekkäistä käyntiä, sitä ei hyväksytä. Olemassa olevia käyntejä ei koskaan siirretä korvaajan tieltä.
- **Yksi totuus käynnin tilasta.** Aikataulu, laskurit ja **Needs attention** -lista käyttävät samaa tilafunktiota, joten ne eivät voi olla keskenään ristiriidassa.

## Testaus

- **Yksikkö- ja komponenttitestit** (Vitest + React Testing Library): 208 testiä. Ne kattavat rajoitteet, matka- ja taukorajat, työaikasäännöt, pisteytyksen, yhdistetyn suunnittelijan, hyväksyntäkomennot, tallennuksen ja keskeiset näkymät.
- **End-to-end-testit** (Playwright, Chromium): koko polku aikataulusta poissaoloon, suunnitelmaan, hyväksyntään ja historiaan sekä tallennuksen säilyminen sivun uudelleenlatauksessa.
- `npm run verify` ajaa kaikki testit, tyyppitarkistuksen, lintterin (oxlint) ja tuotantobuildin.

## Käynnistys

Vaatii Node.js 22.22+ tai 24.15+.

```sh
npm ci
npm run dev                       # kehityspalvelin
```

Testit:

```sh
npx playwright install chromium   # kerran, selaintestejä varten
npm run tests                     # yksikkö- ja E2E-testit
npm run verify                    # testit, tyypit, lint ja build
```

| Komento | Tekee |
| --- | --- |
| `npm run dev` | Käynnistää Vite-kehityspalvelimen |
| `npm run test:unit` | Vitest-yksikkö- ja komponenttitestit |
| `npm run test:e2e` | Playwright-testit Chromiumissa |
| `npm run tests` | Molemmat testisarjat peräkkäin |
| `npm run typecheck` | TypeScript-tarkistus |
| `npm run lint` | oxlint (varoitukset kaatavat) |
| `npm run build` | Tuotantobuild hakemistoon `dist/` |
| `npm run verify` | Kaikki yllä olevat järjestyksessä |

## Keskeneräistä ja rajaukset

- Käyttöliittymä on englanniksi.
- Matka-ajat ovat yksinkertaistettu malli (kolme aluetta, kiinteät matka-ajat 15–45 min), eivät oikeaa reititystä.
- Työaikarajat ovat demon oletuksia eivätkä työlainsäädännön tarkistus.
- Ilmoitukset on vain simuloitu. Mitään ei lähetetä.
- Ei kirjautumista, rooleja eikä monen käyttäjän tukea. Tiedot ovat yhden selaimen `localStorage`ssa.
- Käyttöliittymä on suunniteltu ensisijaisesti työpöytäselaimelle.

Tarkemmat vaatimukset ovat tiedostossa `brief.md`, arkkitehtuuri tiedostossa `TECHNICAL_SPEC.md` ja toteutussuunnitelma tiedostossa `IMPLEMENTATION_PLAN.md`.
