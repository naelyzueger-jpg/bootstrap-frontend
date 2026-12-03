// Daily Dashboard — alle API-Aufrufe und jQuery-Events befinden sich hier.
const LAT = 47.3769;
const LON = 8.5417;
const WINT_LAT = 47.4988;
const WINT_LON = 8.7237;
const CHARGERS_API = "https://data.geo.admin.ch/ch.bfe.ladestellen-elektromobilitaet/data/ch.bfe.ladestellen-elektromobilitaet_de.json";


let map;
let markers = L.layerGroup();
let gymMarkers = L.layerGroup();
let searchPoint = { lat: WINT_LAT, lon: WINT_LON, label: "Winterthur" };
let chargersCache = null;

function showError(selector, message) { $(selector).empty().append($("<p>").addClass("error").text(message)); }
function setLoading(selector) { $(selector).html('<p class="loading">Wird geladen …</p>'); }
function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = x => x * Math.PI / 180;
  const a = Math.sin(rad(lat2-lat1)/2)**2 + Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(rad(lon2-lon1)/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function formatNumber(n, decimals=0) {
  return Number(n).toLocaleString("de-CH", { minimumFractionDigits:decimals, maximumFractionDigits:decimals });
}

// 1. Zufälliges Katzenbild
function loadCat() {
  setLoading("#cat-result");
  $.ajax({ url:"https://api.thecatapi.com/v1/images/search", dataType:"json", cache:false })
    .done(data => {
      if (!data?.[0]?.url) return showError("#cat-result", "Kein Bild gefunden.");
      const img = $("<img>").attr({src:data[0].url, alt:"Zufälliges Katzenbild"});
      $("#cat-result").empty().append(img);
    }).fail(() => showError("#cat-result", "Katzenbild konnte nicht geladen werden."));
}

// 2. Bitcoin in USD und CHF
function loadBitcoin() {
  setLoading("#bitcoin-result");
  $.getJSON("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,chf")
    .done(data => {
      const btc = data?.bitcoin;
      if (!btc || !Number.isFinite(btc.usd) || !Number.isFinite(btc.chf)) return showError("#bitcoin-result", "Keine Kursdaten erhalten.");
      $("#bitcoin-result").empty()
        .append($("<div>").append($("<strong>").text("$ " + formatNumber(btc.usd,2))))
        .append($("<div>").append($("<strong>").text("CHF " + formatNumber(btc.chf,2))));
    }).fail(() => showError("#bitcoin-result", "Kurs nicht verfügbar (evtl. API-Limit). Bitte später erneut versuchen."));
}

// 3. Smartes Wetter, Outfit, Aktivitäten, Hinweise und Highcharts
function loadWeather() {
  setLoading("#weather-summary");
  const url = "https://api.open-meteo.com/v1/forecast";
  $.getJSON(url, {
    latitude:LAT, longitude:LON,
    current:"temperature_2m,precipitation,weather_code,wind_speed_10m",
    daily:"temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code",
    hourly:"temperature_2m,precipitation", forecast_days:5, timezone:"Europe/Zurich"
  }).done(data => {
    const d = data.daily, c = data.current;
    if (!d?.temperature_2m_max?.length || !c) return showError("#weather-summary", "Keine Wetterdaten empfangen.");
    const currentTemp = c.temperature_2m, max = d.temperature_2m_max[0], min = d.temperature_2m_min[0];
    const rain = d.precipitation_sum[0], wind = c.wind_speed_10m, code = c.weather_code;
    const description = code >= 95 ? "Gewitter" : code >= 71 ? "Schnee" : code >= 51 ? "Regen oder Nieselregen" : code >= 45 ? "Nebel" : code >= 3 ? "Bewölkt" : code >= 1 ? "Teilweise sonnig" : "Sonnig";
    $("#weather-summary").empty()
      .append($("<div>").addClass("temperature").text(formatNumber(currentTemp,1)+"°"))
      .append($("<p>").text(description+" · Heute: Tmax "+formatNumber(max,1)+" °C, Tmin "+formatNumber(min,1)+" °C"))
      .append($("<p>").text("Niederschlag: "+formatNumber(rain,1)+" mm · Wind: "+formatNumber(wind,0)+" km/h"));
    $("#outfit").text(currentTemp < 5 ? "Warme Jacke, Schal und feste Schuhe." : currentTemp < 15 ? "Jacke und Pullover im Zwiebellook." : currentTemp < 23 ? "Leichte Jacke oder Hoodie." : "Luftige Kleidung, Sonnenbrille und Wasser.");
    $("#activity").text(code >= 95 || rain >= 8 ? "Indoor-Aktivität: Gym, Museum oder gemütlicher Filmabend." : rain >= 2 ? "Lieber ein Café oder Indoor-Training einplanen." : currentTemp >= 18 ? "Ideal für einen Spaziergang oder eine Fahrradtour." : "Eine Runde draussen mit passender Jacke tut gut.");
    $("#weather-alert").text(code >= 95 ? "Achtung: Gewitter möglich. Unnötige Aufenthalte im Freien vermeiden." : wind >= 50 ? "Achtung: Kräftiger Wind. Draussen vorsichtig sein." : rain >= 8 ? "Viel Regen erwartet. Regenjacke und Schirm mitnehmen." : min <= 0 ? "Frost möglich. Auf glatte Wege achten." : "Keine auffälligen Hinweise aus den geladenen Wetterwerten.");
    renderWeatherChart(data.hourly);
  }).fail(() => showError("#weather-summary", "Wetter-API derzeit nicht erreichbar."));
}
function renderWeatherChart(hourly) {
  if (!hourly?.time?.length) return;
  const categories = hourly.time.map(t => new Date(t).toLocaleString("de-CH", {day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}));
  Highcharts.chart("weather-chart", {
    chart:{backgroundColor:"transparent",zooming:{type:"x"}}, title:{text:null}, credits:{enabled:false},
    xAxis:{categories:categories,tickInterval:12,labels:{rotation:-35,style:{fontSize:"11px"}}},
    yAxis:[{title:{text:"Temperatur (°C)"}},{title:{text:"Niederschlag (mm)"},opposite:true,min:0}],
    tooltip:{shared:true}, legend:{align:"center"},
    series:[{name:"Temperatur",type:"spline",data:hourly.temperature_2m,color:"#0066cc",tooltip:{valueSuffix:" °C"}},
            {name:"Niederschlag",type:"column",data:hourly.precipitation,yAxis:1,color:"#b7b7c3",tooltip:{valueSuffix:" mm"}}],
    responsive:{rules:[{condition:{maxWidth:550},chartOptions:{xAxis:{tickInterval:24}}}]}
  });
}

// 4. Songs über Apples öffentliche iTunes-Such-API (JSONP)
const moodQueries = {
  happy:"happy upbeat pop", calm:"acoustic chill relaxing", energy:"workout dance hits",
  sad:"emotional indie ballad", focus:"instrumental piano ambient"
};
function loadMusic() {
  const mood = $("#mood").val();
  setLoading("#music-result");
  $.ajax({url:"https://itunes.apple.com/search",dataType:"jsonp",timeout:12000,
    data:{term:moodQueries[mood],media:"music",entity:"song",country:"CH",limit:8,explicit:"No"}
  }).done(data => {
    const songs = (data.results || []).filter(s => s.kind === "song").slice(0,5);
    const box = $("#music-result").empty();
    if (!songs.length) return showError("#music-result", "Keine Songs gefunden. Bitte noch einmal versuchen.");
    songs.forEach(song => {
      const row = $("<div>").addClass("song");
      if(song.artworkUrl100) row.append($("<img>").attr({src:song.artworkUrl100,alt:"Albumcover"}));
      const details = $("<div>").addClass("song-main").append($("<strong>").text(song.trackName||"Song"))
        .append($("<span>").text(song.artistName||"Unbekannter Artist"));
      row.append(details);
      if(song.trackViewUrl) row.append($("<a>").attr({href:song.trackViewUrl,target:"_blank",rel:"noopener noreferrer"}).text("Anhören ↗"));
      box.append(row);
    });
  }).fail(() => showError("#music-result", "Songs konnten nicht geladen werden."));
}

// 5. Karte (Leaflet) und Ortssuche über die Schweizer GeoAdmin-API


function initMap() {
  map = L.map("map", {
    scrollWheelZoom: false,
    minZoom: 7,
    maxZoom: 18
  }).setView([WINT_LAT, WINT_LON], 11);

  L.tileLayer(
    "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg",
    {
      attribution: "&copy; swisstopo",
      maxZoom: 18,
      maxNativeZoom: 18
    }
  ).addTo(map);

  markers.addTo(map);

  // Gym-Marker anzeigen, falls vorhanden
  if (typeof gymMarkers !== "undefined") {
    gymMarkers.addTo(map);
  }

  setTimeout(() => map.invalidateSize(), 200);
}


function centerMap(lat, lon, label, zoom = 12) {
  if (!map) return;

  map.invalidateSize();
  map.setView([lat, lon], zoom);

  L.popup()
    .setLatLng([lat, lon])
    .setContent($("<div>").text(label).html())
    .openOn(map);

  $("#map-status").text("Karte: " + label);
}

function searchSwissLocation(query) {
  return $.getJSON(
    "https://api3.geo.admin.ch/rest/services/ech/SearchServer",
    {
      searchText: query,
      type: "locations",
      limit: 20
    }
  );
}

function getSwissPoint(response, postalOnly = false) {
  const results = response.results || [];

  const hit = (
    postalOnly
      ? results.find(r => r.attrs?.origin === "zipcode")
      : null
  ) || results[0];

  const a = hit?.attrs;

  if (!a || !Number.isFinite(Number(a.lat)) ||
      !Number.isFinite(Number(a.lon))) {
    throw new Error("Ort nicht gefunden");
  }

  return {
    lat: Number(a.lat),
    lon: Number(a.lon),
    label: $("<div>")
      .html(a.label || a.detail || "Ort")
      .text()
  };
}

function loadPlace() {
  const q = $("#place").val().trim();

  if (!q) {
    $("#map-status").text("Bitte einen Ort eingeben.");
    return;
  }

  $("#map-status").text("Ort wird gesucht ...");

  searchSwissLocation(q)
    .done(function(data) {
      try {
        const p = getSwissPoint(data);
        centerMap(p.lat, p.lon, p.label, 12);
      } catch (e) {
        $("#map-status").text("Ort nicht gefunden.");
      }
    })
    .fail(function() {
      $("#map-status").text("Ortssuche nicht verfügbar.");
    });
}



// 6. Ladestationen: GeoJSON des BFE, 5 nächste Punkte nach Haversine-Distanz
function parseChargers(data) {
  const features = Array.isArray(data?.features) ? data.features : [];
  return features.map(f=>{
    const coords=f.geometry?.coordinates;
    if(f.geometry?.type!=="Point" || !Array.isArray(coords)) return null;
    const lon=Number(coords[0]), lat=Number(coords[1]);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<45||lat>48.5||lon<5||lon>11) return null;
    const p=f.properties||{};
    return {lat,lon,name:String(p.name||p.Name||p.OperatorName||p.operator||p.title||"Ladestation"),address:String(p.address||p.Address||p.Street||p.street||p.city||"Schweiz")};
  }).filter(Boolean);
}
function loadStations() {
  setLoading("#stations-result");
  const request = chargersCache ? $.Deferred().resolve(chargersCache).promise() : $.getJSON(CHARGERS_API);
  request.done(data=>{
    if(!chargersCache) chargersCache=data;
    const stations=parseChargers(data)
      .map(s=>({...s,distance:distanceKm(searchPoint.lat,searchPoint.lon,s.lat,s.lon)}))
      .sort((a,b)=>a.distance-b.distance).slice(0,5);
    if(!stations.length) return showError("#stations-result","Keine Stationen gefunden.");
    markers.clearLayers();
    const box=$("#stations-result").empty();
    stations.forEach((s,i)=>{
      const marker=L.marker([s.lat,s.lon]).addTo(markers).bindPopup($("<div>").text(s.name).html());
      const item=$("<button>").addClass("station-item").attr("type","button")
        .append($("<strong>").text((i+1)+". "+s.name))
        .append($("<span>").text(formatNumber(s.distance,2)+" km entfernt · "+s.address));
      item.on("click",()=>{centerMap(s.lat,s.lon,s.name);marker.openPopup();document.getElementById("map").scrollIntoView({behavior:"smooth",block:"center"})});
      box.append(item);
    });
    map.fitBounds(L.latLngBounds([[searchPoint.lat,searchPoint.lon],...stations.map(s=>[s.lat,s.lon])]),{padding:[35,35],maxZoom:13});
    $("#map-status").text("5 Ladestationen in der Nähe von "+searchPoint.label+". Station anklicken, um sie zu zentrieren.");
  }).fail(()=>showError("#stations-result","Ladestationen konnten nicht geladen werden. Die BFE-Datei ist gross; bitte erneut versuchen."));
}
function loadStationsByPostalCode() {
  const plz=$("#plz").val().trim();
  if(!/^\d{4}$/.test(plz)) return showError("#stations-result","Bitte eine vierstellige Schweizer PLZ eingeben.");
  setLoading("#stations-result");
  searchSwissLocation(plz).done(data=>{
    try { searchPoint=getSwissPoint(data,true);loadStations(); }
    catch(e){showError("#stations-result","PLZ nicht gefunden.")}
  }).fail(()=>showError("#stations-result","PLZ-Suche nicht erreichbar."));
}

const officialGyms = [
  {
    name: "ACTIV FITNESS Winterthur Archhöfe",
    address: "Archplatz 4, 8400 Winterthur",
    url: "https://www.activfitness.ch/studios/activ-fitness-winterthur-archhoefe/",
    hours: [
      "08:00–21:30",
      "06:30–21:30",
      "06:30–21:30",
      "06:30–21:30",
      "08:00–21:30",
      "09:00–17:00",
      "09:00–17:00"
    ]
  },
  {
    name: "ACTIV FITNESS Winterthur WIN4",
    address: "Grüzefeldstrasse 32, 8400 Winterthur",
    url: "https://www.activfitness.ch/studios/activ-fitness-winterthur-win4/",
    hours: [
      "06:30–21:30",
      "08:00–21:30",
      "06:30–21:30",
      "08:00–21:30",
      "06:30–21:30",
      "09:00–17:00",
      "09:00–17:00"
    ]
  }
];

// 7. Nächstes Aktiv Fitness via OpenStreetMap / Overpass
function loadFitness() {
  setLoading("#fitness-result");
  if(!navigator.geolocation) return findFitness(WINT_LAT,WINT_LON,"Winterthur");
  navigator.geolocation.getCurrentPosition(
    p=>findFitness(p.coords.latitude,p.coords.longitude,"deinem Standort"),
    ()=>findFitness(WINT_LAT,WINT_LON,"Winterthur (Standort nicht freigegeben)"),
    {timeout:8000,maximumAge:300000,enableHighAccuracy:false}
  );
}
function findFitness(lat,lon,origin) {
  const query=`[out:json][timeout:25];(nwr["name"~"aktiv[ -]?fitness",i](around:30000,${lat},${lon}););out center;`;
  $.ajax({url:"https://overpass.kumi.systems/api/interpreter",method:"POST",data:{data:query},dataType:"json",timeout:35000})
    .done(data=>{
      const matches=(data.elements||[]).map(el=>({
        lat:el.lat??el.center?.lat,lon:el.lon??el.center?.lon,name:el.tags?.name||"Aktiv Fitness",
        address:[el.tags?.["addr:street"],el.tags?.["addr:housenumber"],el.tags?.["addr:city"]].filter(Boolean).join(" ")
      })).filter(g=>Number.isFinite(g.lat)&&Number.isFinite(g.lon))
        .map(g=>({...g,distance:distanceKm(lat,lon,g.lat,g.lon)})).sort((a,b)=>a.distance-b.distance);
      const box=$("#fitness-result").empty();
      if(!matches.length) return box.text("Im Umkreis von 30 km wurden keine Aktiv-Fitness-Einträge in OpenStreetMap gefunden.");
      const gym=matches[0];
      box.append($("<div>").addClass("gym-result")
        .append($("<strong>").text(gym.name+" · "+formatNumber(gym.distance,2)+" km Luftlinie"))
        .append($("<p>").text((gym.address||"Adresse nicht hinterlegt")+" · ab "+origin))
        .append($("<a>").attr({href:`https://www.google.com/maps/search/?api=1&query=${gym.lat},${gym.lon}`,target:"_blank",rel:"noopener noreferrer"}).text("Route öffnen ↗")));
      const go=$("<button>").addClass("button button-outline").text("Auf Karte anzeigen").on("click",()=>{centerMap(gym.lat,gym.lon,gym.name);document.getElementById("map").scrollIntoView({behavior:"smooth",block:"center"})});
      box.append(go);
    }).fail(()=>showError("#fitness-result","Gym-Suche nicht erreichbar. OpenStreetMap/Overpass ist möglicherweise ausgelastet."));
}

// 8. Lieblingstier - Google-Bildersuche mit GET-Request
function openAnimalImages() {

  const lieblingstier = "ozelot";

  // Suchbegriff als GET-Parameter übergeben
  const url = "https://www.google.ch/search?q="
    + encodeURIComponent(lieblingstier)
    + "&udm=2";

  // Google-Bildersuche in einem neuen Tab öffnen
  window.open(url, "_blank", "noopener,noreferrer");

}

$(function(){
  initMap();
  $("#btn-cat").on("click",loadCat);
  $("#btn-bitcoin").on("click",loadBitcoin);
  $("#btn-weather").on("click",loadWeather);
  $("#btn-music").on("click",loadMusic);
  $("#btn-fitness").on("click",loadFitness);
  $("#btn-stations").on("click",()=>{searchPoint={lat:WINT_LAT,lon:WINT_LON,label:"Winterthur"};loadStations()});
  $("#btn-plz").on("click",loadStationsByPostalCode);
  $("#btn-place").on("click",loadPlace);
  $("#plz").on("keydown",e=>{if(e.key==="Enter")loadStationsByPostalCode()});
  $("#place").on("keydown",e=>{if(e.key==="Enter")loadPlace()});
  $("#btn-cat").on("click", loadCat);
  $("#btn-tierbilder").on("click", openAnimalImages);

});
