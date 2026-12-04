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

## Keskeiset valinnat

- **Ratkaistava ongelma.** Valitsin poissaolon hoitamisen, koska se on työnjohdon yleisin ja kiireisin poikkeustilanne. Sairastuminen tulee yllättäen, käynnit ovat jo sovittuja, ja korvaaja pitää löytää nopeasti rikkomatta muiden aikataulua. Ongelma on rajattu mutta todellinen, ja siinä on luonnostaan sekä normaali työnkulku että poikkeus: joskus kukaan ei käy.
- **Tietorakenne päätettiin ensin.** Suunnittelin itse, mitä olioita järjestelmässä on ja miten ne liittyvät toisiinsa. Kymmenen erillistä kokoelmaa linkittyy toisiinsa ID:llä: asiakas (Customer), kohde (Property), työntekijä (Employee), toistuva sopimus (RecurringAgreement), käynti (Appointment), työaikamerkintä (WorkTimeEntry), poissaolo (Absence), korvauskierros (Recovery), aikataulumuutos (ScheduleChange) ja ilmoitus (Notification). Kaikki ovat yhdessä versioidussa dokumentissa. Tallennetaan vain faktat. Käynnin tila, loppuaika, matkat, tauot, ehdokkaiden pisteet ja työaikasummat johdetaan niistä aina uudelleen, joten tallennettu tieto ei voi olla ristiriidassa itsensä kanssa. Hyväksytyt muutokset säilyttävät muuttumattoman kuvan ennen- ja jälkeen-tilasta, ja hyväksyntä tekee yhden yhtenäisen tallennuksen.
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

## Käynnistys paikallisesti

### Vaatimukset

- [Node.js](https://nodejs.org/) 22.22+ tai 24.15+ (npm tulee mukana). Tarkista versio: `node --version`.
- [Git](https://git-scm.com/).

Taustapalvelua, tietokantaa, API-avaimia tai `.env`-tiedostoa ei tarvita.

### 1. Kloonaa ja asenna

```sh
git clone https://github.com/BrunoPosa/demo.git vuoro
cd vuoro
npm ci
```

`npm ci` asentaa täsmälleen `package-lock.json`in mukaiset versiot.

### 2. Käynnistä sovellus

```sh
npm run dev
```

Avaa terminaaliin tulostuva osoite, oletuksena http://localhost:5173. Sovellus käynnistyy valmiilla esimerkkitiedoilla.

### 3. Aja testit (valinnainen)

Playwright tarvitsee Chromiumin. Asenna se kerran:

```sh
npx playwright install chromium
```

Linuxilla lisää tarvittaessa järjestelmäkirjastot: `npx playwright install --with-deps chromium`.

```sh
npm run tests     # yksikkö- ja E2E-testit
npm run verify    # testit, tyypit, lint ja tuotantobuild
```

E2E-testit käynnistävät oman kehityspalvelimen porttiin 5180, joten `npm run dev` voi olla samalla käynnissä.

### Komennot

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

## Mitä tekisin seuraavaksi

Nämä jäivät aikarajan vuoksi tekemättä.

### Tiivistys ja parityö, kun korvaajaa ei löydy

Nyt käynti jää ratkaisematta, jos kenenkään päivässä ei ole sille vapaata aukkoa. Moottori ei siirrä olemassa olevia käyntejä. Se on tämän demon tietoinen rajaus. Seuraavaksi rakentaisin ominaisuuden, joka ehdottaa tällaiseen tilanteeseen mahdollisimman pientä uudelleenjärjestelyä:

1. **Tiivistys.** Ohjelma siirtää ympäröivien käyntien aikoja asiakkaan sallimissa rajoissa niin, että pienistä vapaista hetkistä muodostuu yksi yhtenäinen aukko.
2. **Parityö.** Ohjelma ehdottaa, ketkä työntekijät voisivat tehdä viereisiä käyntejä pareittain. Kaksi siivoojaa saa käynnin valmiiksi nopeammin, ja molempien päivään vapautuu aikaa.
3. **Ratkaisemattoman käynnin sijoitus.** Vapautunut aika käytetään ratkaisemattomaan käyntiin, tarvittaessa sekin parityönä. Parina tehty käynti valmistuu nopeammin, joten sen voi aloittaa alkuperäistä myöhemmin tai saada valmiiksi aiemmin. Silloin se mahtuu pienempään aukkoon.

Vaihtoehdot järjestettäisiin sen mukaan, kuinka vähän ne muuttavat: montako käyntiä siirtyy, montako asiakasta saa muutosilmoituksen ja kuinka paljon ajat poikkeavat sovitusta. Ehdottomat rajoitteet pätisivät edelleen, ja jokainen siirto näkyisi suunnitelmassa ennen ja jälkeen. Mikään ei muuttuisi ilman työnjohtajan hyväksyntää, kuten nykyisessäkään työnkulussa. Tietomalliin tarvittaisiin lisäksi asiakkaan sallima aikaikkuna ja arvio siitä, kuinka paljon parityö lyhentää kunkin käynnin kestoa.

### Arkkitehtuurikatselmuksen havainnot

Ajoin lopuksi automaattisen arkkitehtuurikatselmuksen koko historiasta (62 committia). Sen mukaan yksikään yhdeksästä korjauscommitista ei osunut aikataulumoottoriin (rajoitteet, työaika, pisteytys, suunnittelija). Korjaukset osuivat moottorin yläpuolelle, kohtiin, joissa sama sääntö on kopioitu useaan paikkaan. Katselmus ehdotti näitä parannuksia:

- **Käynnin historialle yksi lukumalli.** Käynnin tila, sen rivi aikataulussa ja se, voiko käynnille vielä tehdä jotain, luetaan aikataulumuutoksista kuudessa paikassa, kussakin omalla tavallaan. Yksi moduuli voisi vastata näihin kaikkiin. Viisi yhdeksästä korjauksesta olisi osunut siihen. Katselmuksen mukaan tästä seuraa myös näkyvä virhe: jo tehty käynti poissaolon ajalla näkyy aikataulussa tilassa "Assignee absent", mutta Needs attention -listalla ei.
- **Korvaussuunnitelman tarkastelu domainiin.** Sääntö "ehdokas, jolla on rikkeitä, ei kelpaa" on kopioitu kuuteen paikkaan ja laskurit viiteen, enimmäkseen käyttöliittymään. Yksi kysely voisi palauttaa rivit, summat ja hyväksynnän esteet. Sekä näkymät että hyväksyntäkomento käyttäisivät sitä.
- **Poissaolon esikatselu yhtenä kyselynä.** Silloin lomakkeen esikatselu ja varsinainen kirjauskomento eivät voi erota toisistaan.
- **Selkeämpi raja sovellustilan ja domainin välille.** Esimerkkitietojen palautus olisi tavallinen komento, ja demon päivämäärä ja yhteystiedot tulisivat domainiin kontekstin kautta. Nyt domain lukee ne suoraan seed-datasta.

Tarkemmat vaatimukset ovat tiedostossa `brief.md`, arkkitehtuuri tiedostossa `TECHNICAL_SPEC.md` ja toteutussuunnitelma tiedostossa `IMPLEMENTATION_PLAN.md`.
