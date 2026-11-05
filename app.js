
/* =====================================
   EINSTELLUNGEN
===================================== */

// Fester Standort: Zürich
const latitude = 47.3769;
const longitude = 8.5417;

// API-Key für Open Charge Map
// Hier später deinen eigenen Key eintragen
const openChargeMapKey = "DEIN_API_KEY";


/* =====================================
   1. KATZENBILDER
===================================== */

document.getElementById("katzenButton").addEventListener("click", async function () {

    const ergebnis = document.getElementById("katzenErgebnis");

    ergebnis.textContent = "Katzenbild wird geladen...";

    try {
        // Anfrage an die Katzen-API
        const response = await fetch(
            "https://api.thecatapi.com/v1/images/search"
        );

        if (!response.ok) {
            throw new Error("Katzenbild konnte nicht geladen werden.");
        }

        // JSON-Daten auslesen
        const daten = await response.json();

        // Neues Bild erstellen
        const bild = document.createElement("img");

        bild.src = daten[0].url;
        bild.alt = "Zufälliges Katzenbild";
        bild.className = "img-fluid rounded";

        // Platzhalter durch Bild ersetzen
        ergebnis.replaceChildren(bild);

    } catch (error) {
        ergebnis.textContent = "Fehler beim Laden des Katzenbildes.";
        console.error(error);
    }

});


/* =====================================
   2. BITCOIN-PREIS
===================================== */

document.getElementById("bitcoinButton").addEventListener("click", async function () {

    const ergebnis = document.getElementById("bitcoinErgebnis");

    ergebnis.textContent = "Bitcoin-Preis wird geladen...";

    try {
        // Bitcoin-Preis in USD und CHF abrufen
        const response = await fetch(
            "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,chf"
        );

        if (!response.ok) {
            throw new Error("Bitcoin-Preis konnte nicht geladen werden.");
        }

        const daten = await response.json();

        const usd = daten.bitcoin.usd;
        const chf = daten.bitcoin.chf;

        // Zahlen formatieren
        const usdFormatiert = usd.toLocaleString("de-CH");
        const chfFormatiert = chf.toLocaleString("de-CH");

        // Werte im HTML anzeigen
        ergebnis.innerHTML = `
            <strong>USD:</strong> $${usdFormatiert}<br>
            <strong>CHF:</strong> CHF ${chfFormatiert}
        `;

    } catch (error) {
        ergebnis.textContent = "Fehler beim Laden des Bitcoin-Preises.";
        console.error(error);
    }

});


/* =====================================
   3. WETTER
===================================== */

document.getElementById("wetterButton").addEventListener("click", async function () {

    const ergebnis = document.getElementById("wetterErgebnis");

    ergebnis.textContent = "Wetter wird geladen...";

    try {
        // Wetterdaten für Zürich abrufen
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Wetter konnte nicht geladen werden.");
        }

        const daten = await response.json();

        const temperatur = daten.current.temperature_2m;
        const luftfeuchtigkeit = daten.current.relative_humidity_2m;
        const wind = daten.current.wind_speed_10m;

        // Wetter im HTML anzeigen
        ergebnis.innerHTML = `
            <strong>Ort:</strong> Zürich<br>
            <strong>Temperatur:</strong> ${temperatur} °C<br>
            <strong>Luftfeuchtigkeit:</strong> ${luftfeuchtigkeit} %<br>
            <strong>Wind:</strong> ${wind} km/h
        `;

    } catch (error) {
        ergebnis.textContent = "Fehler beim Laden des Wetters.";
        console.error(error);
    }

});


/* =====================================
   4. STROM-LADESTATIONEN
===================================== */

document.getElementById("ladeButton").addEventListener("click", async function () {

    const ergebnis = document.getElementById("ladeErgebnis");

    ergebnis.textContent = "Ladestationen werden geladen...";

    try {
        // Open Charge Map API
        const url = `https://api.openchargemap.io/v3/poi/?output=json&latitude=${latitude}&longitude=${longitude}&distance=10&distanceunit=KM&maxresults=5&key=${encodeURIComponent(openChargeMapKey)}`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Ladestationen konnten nicht geladen werden.");
        }

        const daten = await response.json();

        // Ergebnisbereich leeren
        ergebnis.innerHTML = "";

        if (daten.length === 0) {
            ergebnis.textContent = "Keine Ladestationen gefunden.";
            return;
        }

        // Liste erstellen
        const liste = document.createElement("ol");

        daten.forEach(function (station) {

            const eintrag = document.createElement("li");

            // Stationsname oder Adresse
            const name = station.AddressInfo.Title || "Unbekannte Station";

            const adresse = station.AddressInfo.AddressLine1 || "";

            eintrag.textContent = `${name} - ${adresse}`;

            liste.appendChild(eintrag);

        });

        ergebnis.appendChild(liste);

    } catch (error) {
        ergebnis.textContent = "Fehler beim Laden der Ladestationen. Prüfe deinen API-Key.";
        console.error(error);
    }

});


/* =====================================
   5. KARTE
===================================== */

document.getElementById("kartenButton").addEventListener("click", function () {

    const ergebnis = document.getElementById("kartenErgebnis");

    // Kartenausschnitt um Zürich
    const bbox = "8.50,47.35,8.58,47.40";

    // OpenStreetMap als eingebettete Karte
    const kartenUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude},${longitude}`;

    // iframe erstellen
    const karte = document.createElement("iframe");

    karte.src = kartenUrl;
    karte.width = "100%";
    karte.height = "300";
    karte.style.border = "0";
    karte.title = "Karte von Zürich";
    karte.loading = "lazy";

    // Platzhalter ersetzen
    ergebnis.replaceChildren(karte);

});
