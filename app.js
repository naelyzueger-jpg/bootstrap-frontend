

$(document).ready(function () {

    // Feste Koordinaten aus der Aufgabenstellung
    const LAT = 47.3769;
    const LON = 8.5417;

    const WINT_LAT = 47.4988;
    const WINT_LON = 8.7237;

    // Die Karte wird erst beim Klicken erstellt
    let karte = null;
    let kartenMarker = null;

    // -----------------------------------
    // 1. KATZENBILD
    // -----------------------------------

    $("#katzenButton").on("click", function () {

        $("#katzenErgebnis").text("Bild wird geladen...");

        $.getJSON("https://api.thecatapi.com/v1/images/search")
            .done(function (daten) {

                const bildUrl = daten[0].url;

                const bild = $("<img>")
                    .attr("src", bildUrl)
                    .attr("alt", "Zufälliges Katzenbild")
                    .addClass("img-fluid rounded");

                $("#katzenErgebnis").empty().append(bild);

            })
            .fail(function () {
                $("#katzenErgebnis").text(
                    "Das Katzenbild konnte nicht geladen werden."
                );
            });

    });


    // -----------------------------------
    // 2. BITCOIN
    // -----------------------------------

    $("#bitcoinButton").on("click", function () {

        $("#bitcoinErgebnis").text("Preis wird geladen...");

        const url = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,chf";

        $.getJSON(url)
            .done(function (daten) {

                const usd = daten.bitcoin.usd;
                const chf = daten.bitcoin.chf;

                const usdText = usd.toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                });

                const chfText = chf.toLocaleString("de-CH", {
                    style: "currency",
                    currency: "CHF"
                });

                $("#bitcoinErgebnis").html(`
                    <h4>${usdText}</h4>
                    <h4>${chfText}</h4>
                `);

            })
            .fail(function () {
                $("#bitcoinErgebnis").text(
                    "Bitcoin-Preis konnte nicht geladen werden."
                );
            });

    });



    // -----------------------------------
    // 3. WETTER ZÜRICH
    // -----------------------------------

    $("#wetterButton").on("click", function () {

        $("#wetterErgebnis").text("Wetter wird geladen...");

        const url =
            `https://api.open-meteo.com/v1/forecast` +
            `?latitude=${LAT}` +
            `&longitude=${LON}` +
            `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
            `&forecast_days=1` +
            `&timezone=Europe/Zurich`;

        $.getJSON(url)
            .done(function (daten) {

                const max = daten.daily.temperature_2m_max[0];
                const min = daten.daily.temperature_2m_min[0];
                const regen = daten.daily.precipitation_sum[0];

                $("#wetterErgebnis").html(`
                    <p><strong>Ort:</strong> Zürich, CH</p>
                    <p><strong>Heute:</strong></p>
                    <p>🌡️ Tmax: ${max} °C</p>
                    <p>❄️ Tmin: ${min} °C</p>
                    <p>🌧️ Niederschlag: ${regen} mm</p>
                `);

            })
            .fail(function () {
                $("#wetterErgebnis").text(
                    "Wetterdaten konnten nicht geladen werden."
                );
            });

    });



    // -----------------------------------
    // 4. LADESTATIONEN WINTERTHUR
    // -----------------------------------

    const ladeUrl =
        "https://data.geo.admin.ch/ch.bfe.ladestellen-elektromobilitaet/data/ch.bfe.ladestellen-elektromobilitaet.json";

    // Entfernung zwischen zwei Koordinaten in km
    function berechneEntfernung(lat1, lon1, lat2, lon2) {
        const R = 6371;

        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;

        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;

        return 2 * R * Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );
    }

    // Koordinaten aus OICP-Daten lesen
    function leseKoordinaten(eintrag) {
        const geo = eintrag.GeoCoordinates || {};

        // Google-Format: "47.5 8.7"
        if (geo.Google?.Coordinates) {
            const teile = geo.Google.Coordinates
                .trim()
                .split(/[,\s]+/)
                .map(Number);

            return {
                lat: teile[0],
                lon: teile[1]
            };
        }

        // Alternatives Koordinatenformat
        const dezimal = geo.DecimalDegree;

        if (dezimal) {
            return {
                lat: Number(dezimal.Latitude),
                lon: Number(dezimal.Longitude)
            };
        }

        return { lat: NaN, lon: NaN };
    }

    $("#ladeButton").on("click", function () {

        $("#ladeErgebnis").text(
            "Ladestationen werden geladen..."
        );

        $.getJSON(ladeUrl)
            .done(function (daten) {

                // Betreiber-Datensätze ermitteln
                let betreiber = Array.isArray(daten)
                    ? daten
                    : daten.EVSEData || [];

                if (!Array.isArray(betreiber)) {
                    betreiber = [betreiber];
                }

                const stationen = [];

                betreiber.forEach(function (operator) {

                    const eintraege =
                        operator.EVSEDataRecord ||
                        operator.EvseDataRecord || [];

                    eintraege.forEach(function (eintrag) {

                        const pos = leseKoordinaten(eintrag);

                        if (!Number.isFinite(pos.lat) ||
                            !Number.isFinite(pos.lon)) {
                            return;
                        }

                        const entfernung = berechneEntfernung(
                            WINT_LAT,
                            WINT_LON,
                            pos.lat,
                            pos.lon
                        );

                        const name =
                            eintrag.ChargingStationNames?.[0]?.value ||
                            operator.OperatorName ||
                            "Ladestation";

                        const adresse = eintrag.Address || {};

                        stationen.push({
                            name: name,
                            ort: adresse.City || "Unbekannt",
                            lat: pos.lat,
                            lon: pos.lon,
                            entfernung: entfernung
                        });

                    });
                });

                // Nächste Stationen zuerst
                stationen.sort(function (a, b) {
                    return a.entfernung - b.entfernung;
                });

                // Mehrere Ladepunkte am selben Standort
                // nur einmal anzeigen
                const gesehen = new Set();

                const naechste = stationen.filter(function (s) {
                    const schluessel =
                        s.lat.toFixed(5) + "," +
                        s.lon.toFixed(5);

                    if (gesehen.has(schluessel)) {
                        return false;
                    }

                    gesehen.add(schluessel);
                    return true;
                }).slice(0, 5);

                const liste = $("<ol>")
                    .addClass("list-group list-group-numbered");

                naechste.forEach(function (station) {

                    const element = $("<li>")
                        .addClass("list-group-item");

                    const titel = $("<strong>")
                        .text(station.name);

                    const details = $("<div>")
                        .addClass("small text-secondary")
                        .text(
                            station.ort + " – " +
                            station.entfernung.toFixed(2) + " km"
                        );

                    element.append(titel, details);
                    liste.append(element);
                });

                if (naechste.length === 0) {
                    $("#ladeErgebnis").text(
                        "Keine Ladestationen gefunden."
                    );
                    return;
                }

                $("#ladeErgebnis").empty().append(liste);

            })
            .fail(function () {
                $("#ladeErgebnis").text(
                    "Ladestationen konnten nicht geladen werden."
                );
            });

    });



    // -----------------------------------
    // 5. KARTE
    // -----------------------------------

    $("#kartenButton").on("click", function () {

        // Karte nur einmal erstellen
        if (karte === null) {

            $("#kartenErgebnis").empty();

            karte = L.map("kartenErgebnis").setView(
                [LAT, LON],
                13
            );

            // Schweizer Landeskarten
            L.tileLayer(
                "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg",
                {
                    maxZoom: 18,
                    attribution: "© swisstopo"
                }
            ).addTo(karte);

            // Marker für Zürich
            kartenMarker = L.marker([LAT, LON])
                .addTo(karte)
                .bindPopup("Zürich, Schweiz")
                .openPopup();

        } else {

            // Bei erneutem Klicken wieder Zürich zeigen
            karte.setView([LAT, LON], 13);

            kartenMarker
                .setLatLng([LAT, LON])
                .bindPopup("Zürich, Schweiz")
                .openPopup();
        }

        // Leaflet soll die Grösse neu berechnen
        setTimeout(function () {
            karte.invalidateSize();
        }, 100);

    });


}); // Ende von $(document).ready(...)

