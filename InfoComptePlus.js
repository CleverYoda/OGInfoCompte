
window.OGInfoCompteStorage = (function() {
  const ROOT_KEY = "OGInfoCompteStorageData"; 
  const VERSION = "1.0.86";
  const VERSION_DATE = "19/12/2026 22:40";
  const LEGACY_FLEET_CAPACITIES_PATH = "OGInfoCompte.DataComplement.DataF";
  const MAX_FLEET_SLOT_FIELD = "MaxNbFleetSlot";
  const MAX_EXPEDITION_SLOT_FIELD = "MaxNbExpeditions";
  const LEGACY_MAX_FLEET_SLOT_KEY = "OGInfoCompteMaxFleetSlot";
  const LEGACY_MAX_EXPEDITION_SLOT_KEY = "OGInfoCompteMaxExpeditions";
  const LEGACY_MAX_FLEET_SLOT_FIELD = "OGInfoCompteMaxFleetSlot";
  const LEGACY_MAX_EXPEDITION_SLOT_FIELD = "OGInfoCompteMaxExpeditions";
  const LEGACY_GROUPED_FLEET_CAPACITIES_KEY = "OGInfoCompteSlotCapacities";
  const LEGACY_FLEET_CAPACITIES_KEY = "cAdditionalDataF";
  const LEGACY_KEYS = [
    { key: "cAdditionalData", path: "OGInfoCompte.DataComplement.Data", format: "json" },
    { key: "cAdditionalDataStorage", path: "OGInfoCompte.DataComplement.DataStorage", format: "json" },
    { key: "cAdditionalListPlanets", path: "OGInfoCompte.DataComplement.ListPlanets", format: "json" },
    { key: "cAdditionalActivePM", path: "OGInfoCompte.DataComplement.ActivePM", format: "json" },
    { key: "cAdditionalSpyReports", path: "OGInfoCompte.DataComplement.SpyReports", format: "json" },
    { key: "cAdditionalSpyReportSelectedCategory", path: "OGInfoCompte.DataComplement.SpyReportSelectedCategory" },
    { key: "apiMonitorEnabled", path: "OGInfoCompte.MonitorApi.Enabled", format: "enabled" },
    { key: "apiMonitorPanelVisible", path: "OGInfoCompte.MonitorApi.PanelVisible", format: "boolean" },
    { key: "apiMonitorActivityMinDelay", path: "OGInfoCompte.MonitorApi.ActivityMinDelay", format: "number" }
  ];

  function getPath(data, path) {
    return path.split(".").reduce((value, part) => (
      value && typeof value === "object" ? value[part] : undefined
    ), data);
  }

  function setPath(data, path, value) {
    const parts = path.split(".");
    let target = data;
    parts.slice(0, -1).forEach(part => {
      if (!target[part] || typeof target[part] !== "object" || Array.isArray(target[part])) {
        target[part] = {};
      }
      target = target[part];
    });
    target[parts[parts.length - 1]] = value;
  }

  function readRoot() {
    const serialized = localStorage.getItem(ROOT_KEY);
    if (serialized === null) return { OGInfoCompte: {} };

    const data = JSON.parse(serialized);
    if (!data || typeof data !== "object" || Array.isArray(data)
        || !data.OGInfoCompte
        || typeof data.OGInfoCompte !== "object"
        || Array.isArray(data.OGInfoCompte)) {
      throw new Error("Le format de OGInfoCompteStorageData est invalide.");
    }
    return data;
  }

  function getLegacyFleetCapacities() {
    let serialized = localStorage.getItem(LEGACY_GROUPED_FLEET_CAPACITIES_KEY);
    if (serialized === null) {
      serialized = localStorage.getItem(LEGACY_FLEET_CAPACITIES_KEY);
    }
    if (serialized !== null) {
      return JSON.parse(serialized);
    }
    const data = readRoot();
    const capacities = getPath(data, LEGACY_FLEET_CAPACITIES_PATH);
    if (capacities && typeof capacities === "object") return capacities;
    const dataSlots = getPath(data, "OGInfoCompte.DataSlots");
    if (!dataSlots || typeof dataSlots !== "object") return null;
    const fleet = dataSlots[MAX_FLEET_SLOT_FIELD] != null
      ? dataSlots[MAX_FLEET_SLOT_FIELD]
      : dataSlots[LEGACY_MAX_FLEET_SLOT_FIELD];
    const expedition = dataSlots[MAX_EXPEDITION_SLOT_FIELD] != null
      ? dataSlots[MAX_EXPEDITION_SLOT_FIELD]
      : dataSlots[LEGACY_MAX_EXPEDITION_SLOT_FIELD];
    return fleet != null || expedition != null
      ? { MxFleetSlot: fleet, MxExpeditions: expedition }
      : null;
  }

  function parseSlotCapacity(value) {
    const capacity = Number(value);
    return Number.isSafeInteger(capacity) && capacity > 0 ? capacity : null;
  }

  function syncFleetSlotDataRoot(fleet, expedition) {
    const data = readRoot();
    const infoCompte = data.OGInfoCompte;
    const dataComplement = infoCompte.DataComplement;
    let changed = false;

    if (dataComplement && typeof dataComplement === "object"
        && Object.prototype.hasOwnProperty.call(dataComplement, "DataF")) {
      delete dataComplement.DataF;
      changed = true;
    }

    let dataSlots = infoCompte.DataSlots;
    if (!dataSlots || typeof dataSlots !== "object" || Array.isArray(dataSlots)) {
      if (fleet !== null || expedition !== null) {
        dataSlots = {};
        infoCompte.DataSlots = dataSlots;
        changed = true;
      } else {
        if (Object.prototype.hasOwnProperty.call(infoCompte, "DataSlots")) {
          delete infoCompte.DataSlots;
          changed = true;
        }
        dataSlots = null;
      }
    }

    if (dataSlots) {
      [
        [MAX_FLEET_SLOT_FIELD, LEGACY_MAX_FLEET_SLOT_FIELD, fleet],
        [MAX_EXPEDITION_SLOT_FIELD, LEGACY_MAX_EXPEDITION_SLOT_FIELD, expedition]
      ].forEach(([field, legacyField, capacity]) => {
        if (Object.prototype.hasOwnProperty.call(dataSlots, legacyField)) {
          delete dataSlots[legacyField];
          changed = true;
        }
        if (capacity === null) {
          if (Object.prototype.hasOwnProperty.call(dataSlots, field)) {
            delete dataSlots[field];
            changed = true;
          }
        } else if (dataSlots[field] !== capacity) {
          dataSlots[field] = capacity;
          changed = true;
        }
      });

      if (Object.keys(dataSlots).length === 0) {
        delete infoCompte.DataSlots;
        changed = true;
      }
    }
    if (changed) saveRoot(data);
  }

  function getFleetSlotCapacities() {
    const data = readRoot();
    const dataSlots = getPath(data, "OGInfoCompte.DataSlots");
    const storedFleet = parseSlotCapacity(dataSlots && dataSlots[MAX_FLEET_SLOT_FIELD]);
    const storedExpedition = parseSlotCapacity(dataSlots && dataSlots[MAX_EXPEDITION_SLOT_FIELD]);
    let legacyCapacities = null;

    if (storedFleet === null || storedExpedition === null) {
      legacyCapacities = getLegacyFleetCapacities();
    }

    const fleet = storedFleet
      || parseSlotCapacity(legacyCapacities && legacyCapacities.MxFleetSlot);
    const expedition = storedExpedition
      || parseSlotCapacity(legacyCapacities && legacyCapacities.MxExpeditions);
    if (fleet === null && expedition === null) return null;
    return { fleet, expedition };
  }

  function setFleetSlotCapacities(capacities) {
    const fleet = parseSlotCapacity(capacities && capacities.fleet);
    const expedition = parseSlotCapacity(capacities && capacities.expedition);
    if (fleet === null || expedition === null) {
      throw new Error("Les capacités de flotte et d'expédition sont invalides.");
    }

    syncFleetSlotDataRoot(fleet, expedition);
    localStorage.removeItem(LEGACY_MAX_FLEET_SLOT_KEY);
    localStorage.removeItem(LEGACY_MAX_EXPEDITION_SLOT_KEY);
    localStorage.removeItem(LEGACY_GROUPED_FLEET_CAPACITIES_KEY);
    localStorage.removeItem(LEGACY_FLEET_CAPACITIES_KEY);
  }

  function migrateFleetSlotData() {
    const data = readRoot();
    const dataSlots = getPath(data, "OGInfoCompte.DataSlots");
    const legacyCapacities = getLegacyFleetCapacities();
    const fleet = parseSlotCapacity(dataSlots && dataSlots[MAX_FLEET_SLOT_FIELD])
      || parseSlotCapacity(localStorage.getItem(LEGACY_MAX_FLEET_SLOT_KEY))
      || parseSlotCapacity(dataSlots && dataSlots[LEGACY_MAX_FLEET_SLOT_FIELD])
      || parseSlotCapacity(legacyCapacities && legacyCapacities.MxFleetSlot);
    const expedition = parseSlotCapacity(dataSlots && dataSlots[MAX_EXPEDITION_SLOT_FIELD])
      || parseSlotCapacity(localStorage.getItem(LEGACY_MAX_EXPEDITION_SLOT_KEY))
      || parseSlotCapacity(dataSlots && dataSlots[LEGACY_MAX_EXPEDITION_SLOT_FIELD])
      || parseSlotCapacity(legacyCapacities && legacyCapacities.MxExpeditions);

    syncFleetSlotDataRoot(fleet, expedition);
    localStorage.removeItem(LEGACY_MAX_FLEET_SLOT_KEY);
    localStorage.removeItem(LEGACY_MAX_EXPEDITION_SLOT_KEY);
    localStorage.removeItem(LEGACY_GROUPED_FLEET_CAPACITIES_KEY);
    localStorage.removeItem(LEGACY_FLEET_CAPACITIES_KEY);
  }

  function saveRoot(data) {
    setPath(data, "OGInfoCompte.Version", {
      version: VERSION,
      timestamp: VERSION_DATE
    });
    localStorage.setItem(ROOT_KEY, JSON.stringify(data));
  }

  function readLegacyValue(mapping, serialized) {
    if (mapping.format === "json") return JSON.parse(serialized);
    if (mapping.format === "enabled") return serialized !== "false";
    if (mapping.format === "boolean") return serialized === "true";
    if (mapping.format === "number") {
      const number = Number(serialized);
      return Number.isSafeInteger(number) ? number : serialized;
    }
    return serialized;
  }

  function migrateLegacyKeys() {
    const data = readRoot();
    const migratedKeys = [];
    let changed = false;

    LEGACY_KEYS.forEach(mapping => {
      const serialized = localStorage.getItem(mapping.key);
      if (serialized === null) return;

      let value;
      try {
        value = readLegacyValue(mapping, serialized);
      } catch (error) {
        console.error(`Impossible de migrer l'ancienne clé ${mapping.key}.`, error);
        return;
      }

      if (getPath(data, mapping.path) === undefined) {
        setPath(data, mapping.path, value);
        changed = true;
      }
      migratedKeys.push(mapping.key);
    });

    const savedVersion = getPath(data, "OGInfoCompte.Version");
    if (!savedVersion || savedVersion.version !== VERSION || !savedVersion.timestamp) {
      changed = true;
    }
    if (changed) saveRoot(data);

    migratedKeys.forEach(key => {
      try {
        localStorage.removeItem(key);
      } catch (error) {
        console.error(`Impossible de supprimer l'ancienne clé ${key}.`, error);
      }
    });
  }

  try {
    migrateLegacyKeys();
  } catch (error) {
    console.error("Impossible d'initialiser le stockage unifié OGInfoCompte.", error);
  }

  try {
    migrateFleetSlotData();
  } catch (error) {
    console.error("Impossible d'initialiser le stockage des capacités de slots.", error);
  }

  return {
    rootKey: ROOT_KEY,
    version: VERSION,
    versionDate: VERSION_DATE,
    getFleetSlotCapacities,
    setFleetSlotCapacities,
    get(path) {
      const value = getPath(readRoot(), path);
      if (value === undefined) return null;
      return value && typeof value === "object"
        ? JSON.parse(JSON.stringify(value))
        : value;
    },
    set(path, value) {
      const data = readRoot();
      setPath(data, path, value);
      saveRoot(data);
    },
    remove(path) {
      const data = readRoot();
      const parts = path.split(".");
      const property = parts.pop();
      const parent = getPath(data, parts.join("."));
      if (parent && typeof parent === "object") delete parent[property];
      saveRoot(data);
    }
  };
})();

function initializeInfoComptePlus() {
    //console.log("currentPage: "+currentPage);
    let cAdditionalData = {
         Status : ""         // Opened, Finished, Closed,
         ,info : "e"
        ,Target : ""         // ToFindGreen, ToFindOrange ,ToFindRed ,Finding, Found, Waiting, Expired, None
        ,TargetTiming : ""   // None, 00:00 mm:ss  //document.querySelector("div.left_content p.auction_info span span").innerHTML,
        ,Item : ""           // None, Label of the item //document.querySelector("div.left_content div.image_140px img").alt,
        ,ItemImage : ""      // Empty image, Url for the item image  (75x75) //document.querySelector("div.left_content div.image_140px img").alt,
        ,BidingCost : ""     // None, NNN.NNN.NNN  //document.querySelector("div.left_content div.currentSum").innerHTML,
        ,NumberOfBids : ""   // None, NNN  //document.querySelector("div.left_content div.numberOfBids").innerHTML,
        ,LastBider : ""      // None, XXXXXXXXXX  //document.querySelector("div.left_content a.currentPlayer").innerHTML.trim(),
        ,BidingTime : ""     // 00:00:00.000
        ,LastRefresh : ""    // 00.00.0000 00:00:00.000  //getCurrentTimeFormatted("2")
    };

    let AdditionalContentTemplate="";
        AdditionalContentTemplate+="<div class=\"hclock1\" style=\"color:white;text-decoration: none;width: 150px;text-align: left;"
        AdditionalContentTemplate+="background: #13181D;background: #171d23;border: 1px solid #3F3D13;background: -moz-linear-gradient(top, #171d23 0%, #101419 100%);"
        AdditionalContentTemplate+="background: -webkit-gradient(linear, left top, left bottom, color-stop(0%, #171d23), color-stop(100%, #101419));   "
        AdditionalContentTemplate+="background: -webkit-linear-gradient(top, #171d23 0%, #101419 100%);    background: -o-linear-gradient(top, #171d23 0%,#101419 100%);    "
        AdditionalContentTemplate+="background: -ms-linear-gradient(top, #171d23 0%,#101419 100%);    background: linear-gradient(top, #171d23 0%,#101419 100%);    "
        AdditionalContentTemplate+="filter: progid:DXImageTransform.Microsoft.gradient( startColorstr='#171d23', endColorstr='#101419',GradientType=0 );"
        AdditionalContentTemplate+="margin-top:3px;-webkit-border-radius: 5px;-moz-border-radius: 5px;border-radius: 5px;padding: 5px;padding-left:10px;display:block\">";
        AdditionalContentTemplate+="<span class=\"cDate\" style=\"color:green;margin-left:95px;font-size:x-small;border:0px red solid;\">00.00.00</span><br>"
        AdditionalContentTemplate+="<span class=\"cPingClock\" style=\"color:yellow;margin-left:68px;border:0px red solid;\">00:00:00.000</span><br>";
        AdditionalContentTemplate+="<div style=\"display: flex;gap: 5px; align-items: flex-start;\"><span class=\"cStatusImage\"><img style=\"display:block;max-height:100px;\" src=\"/cdn/img/item-images/641f4b83c91f51f7bb3b884d883e70776953fcef.png\" width='32' height='32'></span>"
        AdditionalContentTemplate+="<span class=\"cTargetImage\"><img src=\"/cdn/img/item-images/09726bf92556fc12b55ec5ee00516af0223b7713.png\" width='32' height='32'></span>"
        //AdditionalContentTemplate+="<span class=\"cTargetImage\"><img src=\"/cdn/img/item-images/bec85c7b4868bdd5d634d50de17d8c17d56d40b5.png\" width='32' height='32'></span>"
        AdditionalContentTemplate+="<span class=\"cNotificationImage\"><img src=\"https://gf3.geo.gfsrv.net/cdnb1/148d695e299644aacdd2ef9149db0d.jpg\" width='32' height='32'></span>"
        AdditionalContentTemplate+="<span class=\"cStatus\">Open/Closed</span><br></div>";
        AdditionalContentTemplate+="<span class=\"cItemImage\"><img src=\"/cdn/img/item-images/1ee55efe00bb03743ca031a9eaa1374bb936d863.png\" width='64' height='64'></span>"
        AdditionalContentTemplate+="<span class=\"ctargetTimingT\" style=\"font-size: x-large;font-weight: bolder;display:online-block;\">35:30</span><br>"; //aprox. 25mn
        AdditionalContentTemplate+="<span class=\"cLastBider\">XXXXXXXXX</span> <span class=\"cBidingNumber\">(XXX)</span><br>";
        AdditionalContentTemplate+="<span class=\"cBidingCost\">X.XXX.XXX</span><br>";
        AdditionalContentTemplate+="<span class=\"cItem\">Booster XXX en YYYY</span><br>";
        AdditionalContentTemplate+="<span class=\"cLastRefresh\" style=\"color:green;margin-left:83px;font-size:x-small;border:0px red solid;\">00:00:00.000</span><br>";
        AdditionalContentTemplate+="</div>";

    let IdStartRefresh;
    function toIntOrZero(str) {
        const n = parseInt(str, 10);
        return isNaN(n) ? 0 : n;
    }
    function GetTimeObject() {
        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0'); // Jour (2 chiffres)
        const month = String(now.getMonth() + 1).padStart(2, '0'); // Mois (2 chiffres, getMonth() est 0-indexé)
        const year = now.getFullYear(); // Année
        const hours = String(now.getHours()).padStart(2, '0'); // Heures (2 chiffres)
        const minutes = String(now.getMinutes()).padStart(2, '0'); // Minutes (2 chiffres)
        const seconds = String(now.getSeconds()).padStart(2, '0'); // Secondes (2 chiffres)
        const milliseconds = String(now.getMilliseconds()).padStart(3, '0'); // Millisecondes (3 chiffres)
        let val=`${day}.${month}.${year} ${hours}:${minutes}:${seconds}.${milliseconds}`;
        return val;
    }
    function generateJSONFromDiv(divSelect, jsonName) {
    let div = divSelect; //document.querySelector(divSelect);
    if (!div) {
        console.error(`Le div avec "${divSelect}" n'existe pas.`);
        return null;
    }
    if (!div.attributes) {
        console.error(`Le div n'a pas d'attributs "${divSelect}".`);
        return null;
    }
    // On récupère tous les attributs dans un objet
    const attributes = {};
    for (let attr of div.attributes) {
        attributes[attr.name] = attr.value;
    }

    // On crée un objet avec le nom fourni
    let result = {};
        if (jsonName=="")
            result=attributes;
        else
            result[jsonName] = attributes;

    return result;
}

    function CreateAdditionalContent() {
        //console.log("Le DOM est prêt !");
        console.log("currentPage: "+currentPage);
        let AdditionalContent=AdditionalContentTemplate;
        if (document.querySelector("#left")!=null) document.querySelector("#left").innerHTML = AdditionalContentTemplate + document.querySelector("#left").innerHTML;
        IdStartRefresh = setInterval(refreshOgClock1, 147);
        //console.log("Block3: "+document.querySelector("div.left_content div.image_140px img").alt);
    }

    function getCurrentTimeFormatted(StyleMode) {
        const now = new Date();

        const day = String(now.getDate()).padStart(2, '0'); // Jour (2 chiffres)
        const month = String(now.getMonth() + 1).padStart(2, '0'); // Mois (2 chiffres, getMonth() est 0-indexé)
        const year = now.getFullYear(); // Année
        const hours = String(now.getHours()).padStart(2, '0'); // Heures (2 chiffres)
        const minutes = String(now.getMinutes()).padStart(2, '0'); // Minutes (2 chiffres)
        const seconds = String(now.getSeconds()).padStart(2, '0'); // Secondes (2 chiffres)
        const milliseconds = String(now.getMilliseconds()).padStart(3, '0'); // Millisecondes (3 chiffres)
        let val="";
        switch (StyleMode) {
            case "1":
                val=`${day}.${month}.${year}`;
                break;
            case "2":
                val=`${hours}:${minutes}:${seconds}.${milliseconds}`;
                break;
            case "3":
                val=`${day}.${month}.${year} ${hours}:${minutes}:${seconds}.${milliseconds}`;
                break;
        }
        return val;
    }
    function refreshOgClock() {
        if (document.querySelector("div.hclock")!=null) document.querySelector("div.hclock").innerHTML = getCurrentTimeFormatted("2"); //document.querySelector("div.OGameClock").innerHTML;
        const cAddData = window.OGInfoCompteStorage.get("OGInfoCompte.DataComplement.Data");
        if (cAddData != null) {
            if (document.querySelector("div.hclockspot")!=null) document.querySelector("div.hclockspot").innerHTML = cAddData.targetTiming;
        }

    }
    function refreshOgClock1() {
        //if (document.querySelector("div.hclock")!=null) document.querySelector("div.hclock").innerHTML = getCurrentTimeFormatted("2"); //document.querySelector("div.OGameClock").innerHTML;
        if (document.querySelector("div.hclock1 span.cPingClock")!=null) document.querySelector("div.hclock1 span.cPingClock").innerHTML = getCurrentTimeFormatted("2");
        if (document.querySelector("div.hclock1 span.cDate")!=null) document.querySelector("div.hclock1 span.cDate").innerHTML = getCurrentTimeFormatted("1");
        const cAddData = window.OGInfoCompteStorage.get("OGInfoCompte.DataComplement.Data");
        if (cAddData != null) {
        if (document.querySelector("div.hclock1 span.cItem")!=null) document.querySelector("div.hclock1 span.cItem").innerHTML = cAddData.Item;
        if (document.querySelector("div.hclock1 span.cStatus")!=null) document.querySelector("div.hclock1 span.cStatus").innerHTML = cAddData.Status;
        if (document.querySelector("div.hclock1 span.cBidingCost")!=null) document.querySelector("div.hclock1 span.cBidingCost").innerHTML = cAddData.BidingCost+ " (" + cAddData.NumberOfBids + ")";
        if (document.querySelector("div.hclock1 span.cLastBider")!=null) document.querySelector("div.hclock1 span.cLastBider").innerHTML = cAddData.LastBider;
        if (document.querySelector("div.hclock1 span.cLastRefresh")!=null) document.querySelector("div.hclock1 span.cLastRefresh").innerHTML = cAddData.LastRefresh;
        if (document.querySelector("div.hclock1 span.ctargetTiming")!=null) document.querySelector("div.hclock1 span.ctargetTiming").innerHTML = cAddData.targetTiming;
        }

    }
    function generateRandomData() {
        const statuses = ["⚔️", "💥", "⏳", "❌", "❓"];
        const statusLabels = ["AttackInProgress", "Attacked", "Waiting", "Expired", "Unknown"];
        const playerStatuses = ["s", "n", "o", "i", "I", "hp"];//["A", "s", "n", "o", "v", "b", "i", "I", "hp"];
        const timestatuses = ["ok", "medium", "height", "expired", "alert"];
        const coords = ["[1:100:1]", "[2:101:2]", "[3:102:3]", "[4:103:4]", "[5:104:5]","[6:499:15]"];
        const ships = ["1,234,514🛰️", "54,321🛰️", "67,890🛰️", "798,765🛰️", "24,680🛰️","4,895🛰️","15,664,747🛰️"];
        const gains = ["12.383M", "8.916M", "15.676M", "20.169M", "18.709M", "128.729M", "8.774M", "22.746M"];
        const mineScores = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

        return Array.from({ length: 56 }, (_, index) => {
            const gainValue = parseFloat((Math.random() * 125 + 1).toFixed(3)); // gain en millions
            return {
                index,
                timestatus: timestatuses[Math.floor(Math.random() * timestatuses.length)],
                linkattack: "#",
                linkspy: "#",
                elapsedtime: Math.floor(Math.random() * 60) + 1,
                status: statuses[Math.floor(Math.random() * statuses.length)],
                statuslabel: statusLabels[Math.floor(Math.random() * statusLabels.length)],
                gain: gainValue + "M",
                gainNumeric: gainValue, // pour le tri
                coords: coords[Math.floor(Math.random() * coords.length)],
                ships: ships[Math.floor(Math.random() * ships.length)],
                defship: Math.random() < 0.5 ? 0 : Math.floor(Math.random() * 5000) + 1,
                statusplayer: playerStatuses[Math.floor(Math.random() * playerStatuses.length)],
                MineScore: mineScores[Math.floor(Math.random() * mineScores.length)],
                apiKey: crypto.randomUUID()
            };
        });
  }

  function SendSpyProbes() {
   let d;
                                let maxFleetSlots=0;
                                d = window.OGInfoCompteStorage.getFleetSlotCapacities();
                                if (d!=null)
                                    if (d.fleet!=null)
                                        maxFleetSlots = d.fleet;
                                if(maxFleetSlots==0)
                                    showNotification("maxFleetSlots not defined "+maxFleetSlots,"error","MaxSlot");
                                let fleetList=0;
                                if (document.querySelector("table#eventContent tbody tr.eventFleet")!=null) {
                                    if(document.querySelectorAll('table#eventContent tbody tr.eventFleet[data-return-flight="true"], table#eventContent tbody tr.eventFleet[data-mission-type="4"]')!=null)
                                    {
                                        fleetList=Array.from(document.querySelectorAll('table#eventContent tbody tr.eventFleet[data-return-flight="true"], table#eventContent tbody tr.eventFleet[data-mission-type="4"]')).filter(row => {
                                            const spn = row.querySelector("td.countDown span");
                                            return spn && spn.textContent.trim().toLowerCase()!="done"  && spn.textContent.trim().toLowerCase()!="terminé";
                                        }).length;
                                    }
                                }
                                let FleetSlots = maxFleetSlots - fleetList;

                                if (document.querySelector("div.CatchIna div.CatchNbSlots span")!=null) {
                                    document.querySelector("div.CatchIna div.CatchNbSlots span").innerHTML = FleetSlots;
                                }
                                if (FleetSlots<=0) {
                                    //console.log("NoFleetDispo: "+maxFleetSlots+" "+fleetList);
                                    showNotification("No Fleet slot available!! ("+ FleetSlots +")<br>"+maxFleetSlots+" - " +fleetList,"error","FleetSlots");
                                }
                                else
                                    if (document.querySelector("div.CatchIna .CellIna")!=null) {
                                        const firstVisible = [...document.querySelectorAll('.CatchIna .CellIna')].find(div => window.getComputedStyle(div).display !== 'none');
                                        if (firstVisible) {
                                            const link = firstVisible.querySelector('a');
                                            if (link) {
                                                link.click();
                                            }
                                        }
                                        FleetSlots--;
                                         if (document.querySelector("div.CatchIna div.CatchNbSlots span")!=null) {
                                             document.querySelector("div.CatchIna div.CatchNbSlots span").innerHTML = FleetSlots;
                                         }
                                    }

  }

  function ScanForIna(G = 1, S = 1) {
    const ScanTime = new Date().toISOString();
    const Targets = [];

    document.querySelectorAll('.galaxyTable .galaxyRow.ctContentRow.inactive_filter:not(.vacation_filter)')
      .forEach(row => {
        const coords = row.querySelector('.htmlTooltip h1 span')?.innerText || '';
        const planetName = row.querySelector('.cellPlanetName span')?.innerText || '';
        const playerNameElement = row.querySelector('.cellPlayerName .playerName');
        const playerName = playerNameElement && playerNameElement.childNodes[0]
          ? playerNameElement.childNodes[0].nodeValue.trim()
          : '';
        const pAttack = Boolean(row.querySelector('.cellPlanet .microplanet div.fleetHostile'));
        const pBanned = Boolean(row.querySelector('.cellPlayerName span.status_abbr_banned'));
        if (!playerName || pAttack || pBanned) return;

        const onclickAttr = row.querySelector('.cellPlanet a')?.getAttribute('onclick') || '';
        const ranking = row.querySelector('.cellPlayerName .ogl-ranking')?.innerText.trim() || '';
        const statusSpan = row.querySelector('.cellPlayerName pre span');
        let status = '';
        if (statusSpan) {
          const statusText = statusSpan.innerText.trim();
          const tooltip = statusSpan.getAttribute('data-tooltip-title') || '';
          status = `${statusText} - ${tooltip}`.trim();
        }

        const planetImgDiv = row.querySelector('.cellPlanet .microplanet');
        let planetImage = '';
        if (planetImgDiv) {
          const bgStyle = planetImgDiv.style.backgroundImage;
          planetImage = bgStyle.replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
        }

        Targets.push({
          coords,
          planetName,
          planetImage,
          playerName,
          ranking,
          onclickAttr,
          status,
          ScanTime,
          category: ""
        });
      });

    return { Targets };
  }

  function ScanAndPrepareIna(G = 1, S = 1) {
    let d;
    let maxFleetSlots = 0;
    let maxExpeditionsSlots = 0;

    d = window.OGInfoCompteStorage.getFleetSlotCapacities();
    if (d != null) {
      if (d.fleet != null) maxFleetSlots = d.fleet;
      if (d.expedition != null) maxExpeditionsSlots = d.expedition;
    }
    if (maxFleetSlots == 0)
      showNotification("maxFleetSlots not defined " + maxFleetSlots, "error", "MaxSlot");

    let fleetList = 0;
    if (document.querySelector("table#eventContent tbody tr.eventFleet") != null) {
      if (document.querySelectorAll('table#eventContent tbody tr.eventFleet[data-return-flight="true"], table#eventContent tbody tr.eventFleet[data-mission-type="4"]') != null) {
        fleetList = Array.from(document.querySelectorAll(
          'table#eventContent tbody tr.eventFleet[data-return-flight="true"], table#eventContent tbody tr.eventFleet[data-mission-type="4"]'
        ))
          .filter(row => {
            const spn = row.querySelector("td.countDown span");
            return spn
              && spn.textContent.trim().toLowerCase() != "done"
              && spn.textContent.trim().toLowerCase() != "terminé";
          })
          .length;
      }
    }

    const FleetSlots = maxFleetSlots - fleetList;
    const { Targets } = ScanForIna(G, S);
    if (Targets.length === 0) {
      const nextGalaxyButton = document.querySelector(".galaxy_icons.next.ipiHintable");
      if (nextGalaxyButton) {
        nextGalaxyButton.click();
      } else {
        console.error("Bouton de passage à la galaxie suivante introuvable.");
        showNotification("Impossible de passer à la galaxie suivante : bouton introuvable.", "error", "Galaxy");
      }
      return false;
    }

    let catchInaHTML = '<div class="CatchIna" style="display:flex;garp:5px;"><div class="CatchNbSlots" style="width:34px;height:34px;margin:4px;display:flex;justify-content:center;align-items:flex-end;position:relative;color: yellow;font-size: xx-large;"><span>' + FleetSlots + '</span></div>';
    Targets.forEach(item => {
      const onclickAttr = item.onclickAttr.replace(
        /;return\s+false\s*;?$/,
        `; this.closest('.CellIna').style.display='none'; return false;`
      );
      catchInaHTML += `
        <div class="CellIna" style="margin:4px;">
            <a href="javascript:void(0);" onclick="${onclickAttr}" title="${item.playerName} ${item.ranking} (${item.status})<br>${item.planetName}">
                <div class="PlanetIna" style="width:34px;height:34px;display:flex;justify-content:center;align-items:flex-end;position:relative;background-image: url('${item.planetImage}'); background-size: contain;background-repeat:no-repeat;background-position:center;">
                    <div class="CoordIna fleetHostile" style="font-size:8px;color:white; background:rgba(0,0,0,0.5);width:100%;text-align:center;position:absolute;bottom:0;left:0;"><span>${item.coords}</span></div>
                </div>
            </a>
        </div>
`;
    });
    catchInaHTML += '</div>';

    if (document.querySelector("div#inhalt") != null) {
      if (document.querySelector("div.CatchIna")) {
        document.querySelector("div.CatchIna").remove();
      }
      const divcontainer = document.createElement("div");
      divcontainer.innerHTML = catchInaHTML;
      document.querySelector("div#galaxycomponent").insertBefore(
        divcontainer,
        document.querySelector("div#inhalt")
      );
    }
    return true;
  }

  window.ScanForIna = ScanForIna;
  window.ScanAndPrepareIna = ScanAndPrepareIna;

  const SPY_REPORT_STORAGE_PATH = "OGInfoCompte.DataComplement.SpyReports";
  let spyReportsVisible = false;
  let spyReportProcessing = false;
  const SPY_REPORT_CATEGORY_NAMES = ["EnnemySpy", "Target1", "Target2", "Target3", "Target4"];
  const SPY_REPORT_RESOURCE_THRESHOLD = 1500000;

  function getSpyReportStore() {
      const saved = window.OGInfoCompteStorage.get(SPY_REPORT_STORAGE_PATH);
      if (saved == null) {
          return { version: 1, updatedAt: null, reports: [] };
      }

      try {
          const parsed = saved;
          if (parsed && Array.isArray(parsed.reports)) {
              const previous = JSON.stringify(parsed);
              updateSpyReportCategories(parsed);
              if (JSON.stringify(parsed) !== previous) {
                  try {
                      window.OGInfoCompteStorage.set(SPY_REPORT_STORAGE_PATH, parsed);
                  } catch (error) {
                      console.error("Impossible de mettre à jour les catégories des rapports.", error);
                      showNotification("Impossible de mettre à jour les catégories dans localStorage.","error","Spy reports");
                  }
              }
              return parsed;
          }
          throw new Error("Le format de la liste des rapports est invalide.");
      } catch (error) {
          console.error("Impossible de lire les rapports d'espionnage sauvegardés.", error);
          showNotification("La liste des rapports d'espionnage est invalide.","error","Spy reports");
          return null;
      }
  }

  function getSpyNumber(value) {
      const digits = String(value).replace(/[^\d]/g, "");
      return digits ? parseInt(digits, 10) : null;
  }

  function getSpyResource(text, labels) {
      const labelPattern = "(?:" + labels.join("|") + ")";
      const numberPattern = "([\\d]+(?:[\\s.,][\\d]{3})*)";
      let match = new RegExp(labelPattern + "[^\\d]{0,30}" + numberPattern, "i").exec(text);
      if (!match) {
          match = new RegExp(numberPattern + "\\s*" + labelPattern, "i").exec(text);
      }
      return match ? getSpyNumber(match[1]) : null;
  }

  function getSpyReportAttributes(element) {
      const attributes = {};
      Array.from(element.attributes).forEach(attribute => {
          attributes[attribute.name] = attribute.value;
      });
      return attributes;
  }

  function getSpyJsonValue(value) {
      if (value == null || value === "" || value === "-") return null;
      try {
          return JSON.parse(value);
      } catch (error) {
          console.error("Données JSON invalides dans un rapport d'espionnage.", error);
          return null;
      }
  }

  function getSpyUnitCount(units) {
      if (Array.isArray(units)) {
          return units.reduce((total, unit) => total + getSpyUnitCount(unit), 0);
      }
      if (units && typeof units === "object") {
          return Object.values(units).reduce((total, unit) => total + getSpyUnitCount(unit), 0);
      }
      const count = Number(units);
      return Number.isFinite(count) && count > 0 ? count : 0;
  }

  function getSpyReportFacts(report) {
      const rawData = report.rawData || {};
      const resources = report.resources || {};
      const fleetUnits = getSpyJsonValue(rawData["data-raw-fleet"]) || {};
      const defenseUnits = getSpyJsonValue(rawData["data-raw-defense"]) || {};
      const fleetUnitCount = getSpyUnitCount(fleetUnits);
      const defenseUnitCount = getSpyUnitCount(defenseUnits);
      const fleetWeight = getSpyNumber(rawData["data-raw-fleetvalue"]);
      const defenseWeight = getSpyNumber(rawData["data-raw-defensevalue"]);
      const rawResourcesTotal = getSpyNumber(rawData["data-raw-resources"]);
      const resourcesTotal = rawResourcesTotal === null
          ? (resources.metal || 0) + (resources.crystal || 0) + (resources.deuterium || 0)
          : rawResourcesTotal;
      const rawPlayerStatus = getSpyJsonValue(rawData["data-raw-playerstatus"]);
      const playerStatus = Array.isArray(rawPlayerStatus)
          ? rawPlayerStatus.map(status => String(status))
          : (rawPlayerStatus && typeof rawPlayerStatus === "object"
              ? Object.values(rawPlayerStatus).map(status => String(status))
              : (rawData["data-raw-playerstatus"] && rawData["data-raw-playerstatus"] !== "-"
                  ? [String(rawData["data-raw-playerstatus"])]
                  : []));
      const isInactive = playerStatus.some(status => /inactive/i.test(status));
      const enemySpy = Boolean(report.enemySpy)
          || /ogl-spyReportTargetIsSelf/.test((report.attributes && report.attributes.class) || "");
      const hasFleet = fleetUnitCount > 0 || (fleetWeight !== null && fleetWeight > 0);
      const hasDefense = defenseUnitCount > 0 || (defenseWeight !== null && defenseWeight > 0);
      let category = "Target2";
      if (enemySpy) {
          category = "EnnemySpy";
      } else if (resourcesTotal < SPY_REPORT_RESOURCE_THRESHOLD) {
          category = "Target4";
      } else if (hasFleet || hasDefense) {
          category = "Target3";
      } else if (isInactive) {
          category = "Target1";
      }

      return {
          category,
          resourcesTotal,
          fleet: {
              weight: fleetWeight === null || (fleetWeight === 0 && fleetUnitCount > 0) ? fleetUnitCount : fleetWeight,
              units: fleetUnits,
              count: fleetUnitCount
          },
          defense: {
              weight: defenseWeight === null || (defenseWeight === 0 && defenseUnitCount > 0) ? defenseUnitCount : defenseWeight,
              units: defenseUnits,
              count: defenseUnitCount
          },
          playerStatus,
          isInactive,
          enemySpy,
          targetPlanetType: Number(rawData["data-raw-targetplanettype"]) || (report.locationType === "moon" ? 3 : 1)
      };
  }

  function updateSpyReportCategories(store) {
      const categories = {};
      SPY_REPORT_CATEGORY_NAMES.forEach(category => {
          categories[category] = [];
      });

      store.reports.forEach(report => {
          const facts = getSpyReportFacts(report);
          Object.assign(report, facts);
          const savedFleet = {};
          Object.keys(report.fleetToSend || {}).forEach(shipId => {
              const count = Number(report.fleetToSend[shipId]);
              if (/^\d+$/.test(shipId) && Number.isSafeInteger(count) && count > 0) {
                  savedFleet[shipId] = count;
              }
          });
          report.fleetToSend = savedFleet;
          if (!categories[report.category]) {
              categories[report.category] = [];
          }
          categories[report.category].push(report.key);
      });

      store.categories = categories;
  }

  function persistSpyReportStore(store, errorMessage) {
      updateSpyReportCategories(store);
      store.updatedAt = new Date().toISOString();
      try {
          window.OGInfoCompteStorage.set(SPY_REPORT_STORAGE_PATH, store);
          return true;
      } catch (error) {
          console.error(errorMessage, error);
          showNotification("Impossible d'enregistrer la modification des rapports dans localStorage.","error","Spy reports");
          return false;
      }
  }

  function isSpyReportExpired(report, now = Date.now()) {
      const expiry = Date.parse(report.expiresAt || "");
      if (!isNaN(expiry)) return expiry <= now;
      const reportTime = Date.parse(report.reportedAt || report.scannedAt || "");
      return !isNaN(reportTime) && reportTime + 60 * 60 * 1000 <= now;
  }

  function getSpyReportFleetSelection(report) {
      const selectedShipIds = new Set();
      document.querySelectorAll("span.ogl-option.ogl-fleet-ship.choice").forEach(option => {
          Array.from(option.classList).forEach(className => {
              const match = className.match(/^ogl-fleet-(\d+)$/);
              if (match) selectedShipIds.add(match[1]);
          });
      });
      if (selectedShipIds.size === 0) return {};

      const normalizeCoordinates = value => {
          const match = String(value || "").match(/(\d{1,2})\s*:\s*(\d{1,3})\s*:\s*(\d{1,2})/);
          return match ? `${match[1]}:${match[2]}:${match[3]}` : null;
      };
      const reportIds = [
          report.rawData && report.rawData["data-raw-hashcode"],
          report.messageId
      ].filter(Boolean);
      const reportRows = Array.from(document.querySelectorAll("tr[data-report-id]"));
      let reportRow = reportIds.length > 0
          ? reportRows.find(row => reportIds.includes(row.getAttribute("data-report-id")))
          : null;
      if (!reportRow) {
          reportRow = reportRows.find(row => {
              const cell = row.querySelector("td.ogl-cargo-choice[data-coords]");
              return cell && normalizeCoordinates(cell.getAttribute("data-coords")) === report.coordinates;
          });
      }

      let cargoCell = reportRow && reportRow.querySelector("td.ogl-cargo-choice[data-coords]");
      if (cargoCell && normalizeCoordinates(cargoCell.getAttribute("data-coords")) !== report.coordinates) {
          cargoCell = null;
      }
      if (!cargoCell) {
          cargoCell = reportRows.map(row => row.querySelector("td.ogl-cargo-choice[data-coords]"))
              .find(cell => cell && normalizeCoordinates(cell.getAttribute("data-coords")) === report.coordinates);
      }
      if (!cargoCell) return {};

      const selectedShips = {};
      selectedShipIds.forEach(shipId => {
          const count = Number(cargoCell.getAttribute(`data-ship-${shipId}`));
          if (Number.isSafeInteger(count) && count > 0) {
              selectedShips[shipId] = count;
          }
      });
      return selectedShips;
  }

  function getSpyReportTimestamp(value) {
      if (!value) return null;
      if (/^\d{10}$/.test(value)) return new Date(parseInt(value, 10) * 1000);
      if (/^\d{13}$/.test(value)) return new Date(parseInt(value, 10));
      const timestamp = Date.parse(value);
      return isNaN(timestamp) ? null : new Date(timestamp);
  }

  function scanSpyReports() {
      if (currentPage !== "messages") return null;

      const store = getSpyReportStore();
      if (store == null) return null;

      const now = new Date();
      const nowMs = now.getTime();
      let added = 0;
      let updated = 0;
      const scannedSpyMessages = [];
      const messages = document.querySelectorAll("#messages div.messagesHolder div.msg");

      messages.forEach((message, index) => {
          const rawText = (message.innerText || message.textContent || "").trim();
          const rawDataElement = message.querySelector(".rawMessageData");
          const rawData = rawDataElement ? getSpyReportAttributes(rawDataElement) : {};
          const enemySpy = message.classList.contains("ogl-spyReportTargetIsSelf");
          const reportTitle = message.querySelector(".msgTitle");
          const titleText = reportTitle ? reportTitle.textContent : "";
          const attributeValues = [message.outerHTML];
          [message, ...message.querySelectorAll("*")].forEach(element => {
              Array.from(element.attributes).forEach(attribute => attributeValues.push(attribute.value));
          });
          const searchableText = rawText + " " + attributeValues.join(" ");
          const filteredCoordinates = message.getAttribute("data-messages-filters-coordinates");
          const rawCoordinates = rawData["data-raw-coordinates"];
          const coordinateMatch = searchableText.match(/\[?(\d{1,2})\s*:\s*(\d{1,3})\s*:\s*(\d{1,2})\]?/);
          const coordinates = coordinateMatch
              ? (rawCoordinates || (filteredCoordinates && filteredCoordinates.replace(/[\[\]]/g, "")) || `${coordinateMatch[1]}:${coordinateMatch[2]}:${coordinateMatch[3]}`)
              : (rawCoordinates || (filteredCoordinates && filteredCoordinates.replace(/[\[\]]/g, "")) || "");
          const planetType = rawData["data-raw-targetplanettype"];
          const locationType = planetType === "3" || /\b(moon|lune)\b/i.test(rawText) ? "moon" : "planet";
          const messageId = message.getAttribute("data-msg-id") || String(index + 1);
          const key = coordinates ? `coords:${coordinates}:${locationType}${enemySpy ? ":enemy" : ""}` : `message:${messageId}`;
          const resources = {
              metal: getSpyNumber(rawData["data-raw-metal"]) ?? getSpyResource(rawText, ["metal", "m[eé]tal"]),
              crystal: getSpyNumber(rawData["data-raw-crystal"]) ?? getSpyResource(rawText, ["crystal", "cristal"]),
              deuterium: getSpyNumber(rawData["data-raw-deuterium"]) ?? getSpyResource(rawText, ["deuterium", "deut[eé]rium", "deut"])
          };
          const rawLoot = rawData["data-raw-loot"];
          const rawLootPercent = /^\d+$/.test(rawLoot || "") ? parseInt(rawLoot, 10) : null;
          const isSpyReport = enemySpy
              || (rawDataElement && [50, 75, 100].includes(rawLootPercent))
              || /espionage report|rapport d['’ ]espionnage/i.test(titleText);
          if (!coordinates || !isSpyReport) return;

          const lootMatch = searchableText.match(/(?:loot|plunder|butin|pillage)[^\n%]{0,60}\b(50|75|100)\s*%/i)
              || searchableText.match(/\b(50|75|100)\s*%/);
          const lootPercent = [50, 75, 100].includes(rawLootPercent)
              ? rawLootPercent
              : (lootMatch ? parseInt(lootMatch[1], 10) : null);
          const reportTimeElement = message.querySelector("time[datetime]");
          const reportTimeValue = (reportTimeElement && reportTimeElement.getAttribute("datetime"))
              || rawData["data-raw-timestamp"]
              || message.getAttribute("data-date")
              || message.getAttribute("data-timestamp");
          const reportDate = getSpyReportTimestamp(reportTimeValue);
          const reportTimeMs = reportDate ? reportDate.getTime() : NaN;
          const reportedAt = reportDate ? reportDate.toISOString() : null;
          const existingIndex = store.reports.findIndex(report => report.key === key);
          const existingReport = existingIndex === -1 ? null : store.reports[existingIndex];
          const liveFleetSelection = getSpyReportFleetSelection({ coordinates, messageId, rawData });
          let expiresAt = new Date((reportedAt ? reportTimeMs : nowMs) + 60 * 60 * 1000).toISOString();
          if (!reportedAt && existingReport && existingReport.rawText === rawText && existingReport.expiresAt) {
              expiresAt = existingReport.expiresAt;
          }
          const reportData = {
              key,
              messageId,
              coordinates: coordinates || null,
              locationType,
              targetPlanetType: Number(planetType) || (locationType === "moon" ? 3 : 1),
              resources,
              resourcesTotal: getSpyNumber(rawData["data-raw-resources"]),
              lootPercent,
              loot: lootPercent === null
                  ? null
                  : {
                      metal: resources.metal === null ? null : Math.floor(resources.metal * lootPercent / 100),
                      crystal: resources.crystal === null ? null : Math.floor(resources.crystal * lootPercent / 100),
                      deuterium: resources.deuterium === null ? null : Math.floor(resources.deuterium * lootPercent / 100)
                  },
              scannedAt: now.toISOString(),
              reportedAt,
              expiresAt,
              enemySpy,
              fleetToSend: Object.keys(liveFleetSelection).length > 0
                  ? liveFleetSelection
                  : (existingReport && existingReport.fleetToSend ? existingReport.fleetToSend : {}),
              rawText,
              rawHtml: message.innerHTML,
              attributes: getSpyReportAttributes(message),
              rawData
          };
          Object.assign(reportData, getSpyReportFacts(reportData));

          if (existingIndex === -1) {
              store.reports.push(reportData);
              added++;
          } else {
              store.reports[existingIndex] = reportData;
              updated++;
          }
          scannedSpyMessages.push({ message, key });
      });

      updateSpyReportCategories(store);
      store.updatedAt = now.toISOString();
      try {
          window.OGInfoCompteStorage.set(SPY_REPORT_STORAGE_PATH, store);
      } catch (error) {
          console.error("Impossible de sauvegarder les rapports d'espionnage.", error);
          showNotification("Impossible de sauvegarder les rapports d'espionnage dans localStorage.","error","Spy reports");
          return null;
      }

      let persistedStore;
      try {
          persistedStore = window.OGInfoCompteStorage.get(SPY_REPORT_STORAGE_PATH);
      } catch (error) {
          console.error("Impossible de vérifier les rapports sauvegardés.", error);
          showNotification("La sauvegarde des rapports n'a pas pu être vérifiée ; aucun message ne sera supprimé.","error","Spy reports");
          return null;
      }
      const persistedKeys = new Set(
          persistedStore && Array.isArray(persistedStore.reports)
              ? persistedStore.reports.map(report => report.key)
              : []
      );
      const messagesToDelete = scannedSpyMessages
          .filter(candidate => persistedKeys.has(candidate.key))
          .map(candidate => candidate.message);
      if (messagesToDelete.length !== scannedSpyMessages.length) {
          console.error("Certains rapports d'espionnage n'ont pas été retrouvés dans la sauvegarde.", {
              scanned: scannedSpyMessages.length,
              persisted: messagesToDelete.length
          });
          showNotification("La sauvegarde de tous les rapports n'a pas pu être confirmée ; aucun message ne sera supprimé.","error","Spy reports");
          return null;
      }

      showNotification(`${added} nouveau(x) rapport(s), ${updated} actualisé(s).`,"info","Spy reports");
      return { store, messagesToDelete };
  }

  function formatSpyMagnitude(value) {
      if (value == null || !Number.isFinite(Number(value))) return "--";
      const amount = Number(value);
      if (amount === 0) return "0";
      if (amount > 700000000000) return `${(amount / 1000000000000).toFixed(2)}T`;
      if (amount > 700000000) return `${(amount / 1000000000).toFixed(2)}B`;
      return `${(amount / 1000000).toFixed(2)}M`;
  }

  function formatSpyForceMagnitude(value) {
      if (value == null || !Number.isFinite(Number(value))) return "--";
      const amount = Number(value);
      if (amount === 0) return "0";
      if (amount > 0 && amount < 1000000) return `${(amount / 1000).toFixed(2)}k`;
      return formatSpyMagnitude(amount);
  }

  function getSpyReportAgeColor(ageMinutes) {
      if (ageMinutes === null) return "#777";
      if (ageMinutes <= 15) return "#006400";
      if (ageMinutes <= 30) return "#ff8c00";
      if (ageMinutes <= 45) return "#1e90ff";
      return "#808080";
  }

  function getActiveSpyMissions() {
      const activeMissions = new Map();
      document.querySelectorAll("#eventContent tr.eventFleet").forEach(fleet => {
          const missionId = fleet.getAttribute("data-mission-type");
          if (missionId !== "1" && missionId !== "6") return;

          const countdown = fleet.querySelector("td.countDown");
          if (countdown && /^(done|terminé)$/i.test(countdown.textContent.trim())) return;

          const targetLink = fleet.querySelector("td.destCoords a");
          const match = targetLink && targetLink.textContent.match(/(\d{1,2})\s*:\s*(\d{1,3})\s*:\s*(\d{1,2})/);
          if (!match) return;

          const coordinates = `${match[1]}:${match[2]}:${match[3]}`;
          const targetIcon = fleet.querySelector("td.destFleet .planetIcon");
          const locationType = targetIcon && targetIcon.classList.contains("moon") ? "moon" : "planet";
          activeMissions.set(coordinates, {
              missionId,
              locationType,
              returning: fleet.getAttribute("data-return-flight") === "true"
          });
      });
      return activeMissions;
  }

  function getSpyReportDisplayRows(store) {
      updateSpyReportCategories(store);
      const activeMissions = getActiveSpyMissions();

      return store.reports.slice().sort((a, b) => {
          const categoryDifference = SPY_REPORT_CATEGORY_NAMES.indexOf(a.category) - SPY_REPORT_CATEGORY_NAMES.indexOf(b.category);
          const resourceDifference = getSpyReportFacts(b).resourcesTotal - getSpyReportFacts(a).resourcesTotal;
          return categoryDifference
              || resourceDifference
              || String(a.coordinates || a.messageId).localeCompare(String(b.coordinates || b.messageId));
      }).map(report => {
          const facts = getSpyReportFacts(report);
          const reportTime = Date.parse(report.reportedAt || report.scannedAt);
          const ageMinutes = isNaN(reportTime) ? null : Math.max(0, Math.floor((Date.now() - reportTime) / 60000));
          const activeMission = activeMissions.get(report.coordinates);
          const displayResources = report.loot || report.resources || {};
          const rawCounterEspionage = (report.rawData || {})["data-raw-counterespionagechance"];
          const counterEspionageFallback = (report.attributes || {})["data-messages-filters-counterespionagechance"];
          const parsedRawCounterEspionage = getSpyNumber(rawCounterEspionage);
          const parsedCounterEspionage = parsedRawCounterEspionage === null
              ? getSpyNumber(counterEspionageFallback)
              : parsedRawCounterEspionage;
          const resourceTotal = ["metal", "crystal", "deuterium"].reduce(
              (total, key) => total + (Number(displayResources[key]) || 0),
              0
          );
          const forceWeight = facts.fleet.weight + facts.defense.weight;
          return {
              report,
              facts,
              resources: displayResources,
              resourceTotal,
              resourceTotalDisplay: formatSpyMagnitude(resourceTotal),
              forceWeight,
              forceDisplay: formatSpyForceMagnitude(forceWeight),
              counterEspionageChance: parsedCounterEspionage === null
                  ? null
                  : Math.max(0, Math.min(100, parsedCounterEspionage)),
              ageMinutes,
              ageColor: getSpyReportAgeColor(ageMinutes),
              activeMission: activeMission || null
          };
      });
  }

  function toggleSpyReportList() {
      if (currentPage !== "messages") return;
      if (typeof window.toggleInfoComptePlusSpyReportView !== "function") {
          showNotification("L'affichage des rapports n'est pas disponible.","error","Spy reports");
          return;
      }
      window.toggleInfoComptePlusSpyReportView(!spyReportsVisible);
  }

  function getSpyMessageDeleteButton(message) {
      const messageId = message.getAttribute("data-msg-id");
      if (messageId) {
          const spyTableTrash = Array.from(document.querySelectorAll("button.icon.icon_trash[data-id]"))
              .find(button => button.getAttribute("data-id") === messageId);
          if (spyTableTrash) return spyTableTrash;
      }
      return message.querySelector("button.msgDeleteBtn[data-message-id], button.msgDeleteBtn");
  }

  const spyButtonOriginalStyles = new WeakMap();

  function restoreSpyButtonHighlight(button) {
      const originalStyles = spyButtonOriginalStyles.get(button);
      if (!originalStyles) return;
      button.style.backgroundColor = originalStyles.backgroundColor;
      button.style.boxShadow = originalStyles.boxShadow;
      button.style.transition = originalStyles.transition;
      button.style.color = originalStyles.color;
      button.style.webkitTextFillColor = originalStyles.webkitTextFillColor;
      spyButtonOriginalStyles.delete(button);
  }

  function highlightSpyButton(button, color, hideIcon) {
      restoreSpyButtonHighlight(button);
      spyButtonOriginalStyles.set(button, {
          backgroundColor: button.style.backgroundColor,
          boxShadow: button.style.boxShadow,
          transition: button.style.transition,
          color: button.style.color,
          webkitTextFillColor: button.style.webkitTextFillColor
      });
      button.style.setProperty("background-color", color, "important");
      button.style.boxShadow = `0 0 8px ${color}`;
      if (hideIcon) {
          button.style.setProperty("color", "transparent", "important");
          button.style.setProperty("-webkit-text-fill-color", "transparent", "important");
      }
  }

  function isSpyProbeSentAlert(text, expectedCoordinates) {
      const normalizedText = text.replace(/\s+/g, " ");
      const sentMessage = /\b(?:send|sent)\s+(?:espionage|espionnage)\s+probes?\s+to\b/i.test(normalizedText)
          || /sonde(?:s)?\s+d['’ ]espionnage.{0,50}\b(?:envoyée|envoyées|vers)\b/i.test(normalizedText);
      if (!sentMessage) return false;

      const alertCoordinates = normalizedText.match(/\b\d{1,2}\s*:\s*\d{1,3}\s*:\s*\d{1,2}\b/);
      if (!expectedCoordinates || !alertCoordinates) return true;
      return alertCoordinates[0].replace(/\s/g, "") === expectedCoordinates;
  }

  function spyRowCoordinates(row) {
      const match = row.textContent.match(/\b\d{1,2}\s*:\s*\d{1,3}\s*:\s*\d{1,2}\b/);
      return match ? match[0].replace(/\s/g, "") : null;
  }

  function clickSpyButtonAndConfirm(row, button) {
      const expectedCoordinates = spyRowCoordinates(row);
      let confirmed = false;
      const observer = new MutationObserver(records => {
          if (confirmed) return;
          const alertDetected = records.some(record => {
              const addedText = Array.from(record.addedNodes)
                  .map(node => node.textContent || "")
                  .join(" ");
              const changedText = record.type === "characterData" ? record.target.textContent || "" : "";
              return isSpyProbeSentAlert(`${addedText} ${changedText}`, expectedCoordinates);
          });
          if (!alertDetected) return;

          confirmed = true;
          clearTimeout(timeout);
          observer.disconnect();
          highlightSpyButton(button, "#32cd32", false);
      });
      const timeout = setTimeout(() => {
          observer.disconnect();
          if (!confirmed) highlightSpyButton(button, "#b00020", true);
      }, 1200);

      observer.observe(document.body, { childList: true, characterData: true, subtree: true });
      button.click();
  }

  function clickFirstSpyMessageOption(optionClass) {
      if (currentPage !== "messages") return;
      const activeElement = document.activeElement;
      if (activeElement
          && (activeElement.matches("input, textarea, select") || activeElement.isContentEditable)) return;

      const firstMessage = document.querySelector("table.ogl-spyTable tbody tr");
      if (optionClass === "icon_trash" && firstMessage) {
          const spyTableDeleteButton = firstMessage.querySelector("td.ogl-spyOptions button.icon.icon_trash");
          if (spyTableDeleteButton) {
              spyTableDeleteButton.click();
              firstMessage.remove();
          }
          return;
      }

      const optionButton = firstMessage
          && firstMessage.querySelector(`td.ogl-spyOptions button.icon.${optionClass}`);
      if (!optionButton) return;
      if (optionClass === "icon_eye") {
          clickSpyButtonAndConfirm(firstMessage, optionButton);
          return;
      }
      optionButton.click();
  }

  function selectSecondWaveSpyFleet() {
      if (currentPage !== "messages") return;
      const activeElement = document.activeElement;
      if (activeElement
          && (activeElement.matches("input, textarea, select") || activeElement.isContentEditable)) return;

      const attackedRows = Array.from(document.querySelectorAll(
          "table.ogl-spyTable tbody tr.ogi-attacked:not(.spyTable-extended)"
      ));
      const lastAttackedRow = attackedRows.length > 0
          ? attackedRows[attackedRows.length - 1]
          : null;
      attackedRows.slice(0, -1).forEach(row => {
          let nextRow = row.nextElementSibling;
          while (nextRow && nextRow.classList.contains("spyTable-extended")) {
              const extendedRow = nextRow;
              nextRow = nextRow.nextElementSibling;
              extendedRow.remove();
          }
          row.remove();
      });

      const reportRow = lastAttackedRow
          || document.querySelector("table.ogl-spyTable tbody tr.ogl-marked:not(.spyTable-extended)");
      if (!reportRow) {
          showNotification("Aucun rapport d'espionnage sélectionné.", "error", "Fleet");
          return;
      }

      if (reportRow.getAttribute("data") === "closed") {
          const lootableCell = reportRow.querySelector("td.ogl-lootable");
          if (!lootableCell) {
              showNotification("Impossible de développer le détail du rapport sélectionné.", "error", "Fleet");
              return;
          }
          lootableCell.click();
      }

      if (reportRow.getAttribute("data") !== "expanded") {
          showNotification("Le détail du rapport d'espionnage n'a pas pu être développé.", "error", "Fleet");
          return;
      }

      const waveRow = reportRow.nextElementSibling;
      if (!waveRow || !waveRow.classList.contains("spyTable-extended")) {
          showNotification("La deuxième vague de vaisseaux est introuvable.", "error", "Fleet");
          return;
      }

      const fleetLink = waveRow.querySelector("td.ogl-cargo-choice a[href*='component=fleetdispatch']");
      if (!fleetLink) {
          showNotification("Le lien de flotte de la deuxième vague est introuvable.", "error", "Fleet");
          return;
      }
      fleetLink.click();
  }

  function prefixSpyTablePlayersWithMineLevels() {
      if (currentPage !== "messages") return;
      const activeElement = document.activeElement;
      if (activeElement
          && (activeElement.matches("input, textarea, select") || activeElement.isContentEditable)) return;

      const messagesById = new Map(
          Array.from(document.querySelectorAll("#messages div.messagesHolder div.msg[data-msg-id]"))
              .map(message => [message.getAttribute("data-msg-id"), message])
      );
      document.querySelectorAll("table.ogl-spyTable tbody tr[data-report-id]").forEach(row => {
          const nameCell = row.querySelector("td.ogl-name");
          const reportId = row.getAttribute("data-report-id");
          const message = messagesById.get(reportId);
          const rawBuildingsElement = message && message.querySelector(".rawMessageData[data-raw-buildings]");
          const buildings = rawBuildingsElement
              ? getSpyJsonValue(rawBuildingsElement.getAttribute("data-raw-buildings"))
              : null;
          const levels = buildings && typeof buildings === "object" && !Array.isArray(buildings)
              ? ["1", "2", "3"].map(id => buildings[id] === undefined ? 0 : Number(buildings[id]))
              : null;
          const prefix = nameCell && nameCell.querySelector("span.ogi-mine-level-prefix");

          if (!nameCell) return;
          if (!levels || levels.some(level => !Number.isSafeInteger(level) || level < 0)) {
              if (prefix) prefix.remove();
              return;
          }

          const [metal, crystal, deuterium] = levels;
          const score = deuterium * 3 + crystal * 1.5 + metal;
          const levelPrefix = prefix || document.createElement("span");
          levelPrefix.className = "ogi-mine-level-prefix ogl-tooltipLeft";
          levelPrefix.textContent = `${score} `;
          levelPrefix.title = `M-C-D : ${metal}-${crystal}-${deuterium} ; score = ${deuterium}×3 + ${crystal}×1,5 + ${metal}`;
          if (!prefix) nameCell.insertBefore(levelPrefix, nameCell.firstChild);
      });
  }

  async function processSpyReports() {
      if (currentPage !== "messages" || spyReportProcessing) return;
      spyReportProcessing = true;

      try {
          if (typeof window.toggleInfoComptePlusSpyReportView !== "function"
              || !window.toggleInfoComptePlusSpyReportView(false)) {
              return;
          }
          if (!document.querySelector("#messages div.messagesHolder")) {
              showNotification("Conteneur messagesHolder introuvable ; aucun rapport n'a été traité.","error","Spy reports");
              return;
          }
          const scanResult = scanSpyReports();
          if (!scanResult) return;

          const deleteTargets = scanResult.messagesToDelete.map(message => ({
              message,
              button: getSpyMessageDeleteButton(message)
          }));
          const missingButtons = deleteTargets.filter(target => !target.button);
          if (missingButtons.length > 0) {
              console.error("Bouton de suppression introuvable pour certains rapports sauvegardés.", {
                  messageIds: missingButtons.map(({ message }) => message.getAttribute("data-msg-id"))
              });
              showNotification(`${missingButtons.length} rapport(s) sauvegardé(s) sans bouton de suppression ; aucun message ne sera supprimé.`,"error","Spy reports");
              return;
          }

          if (deleteTargets.length > 0) {
              showNotification(`Suppression progressive de ${deleteTargets.length} rapport(s) sauvegardé(s)...`,"info","Spy reports");
          }
          for (let index = 0; index < deleteTargets.length; index++) {
              const target = deleteTargets[index];
              const deleteButton = getSpyMessageDeleteButton(target.message);
              if (!deleteButton || !deleteButton.isConnected) {
                  if (target.message.isConnected) {
                      throw new Error(`Le bouton de suppression du message ${target.message.getAttribute("data-msg-id")} n'est plus disponible.`);
                  }
              } else {
                  deleteButton.click();
              }
              await new Promise(resolve => setTimeout(resolve, 800 + Math.floor(Math.random() * 501)));
          }

          const remainingMessages = deleteTargets.filter(({ message }) => message.isConnected);
          if (remainingMessages.length > 0) {
              showNotification(`${remainingMessages.length} rapport(s) restent dans la boîte ; la liste n'a pas été affichée.`,"error","Spy reports");
              return;
          }

          if (typeof window.toggleInfoComptePlusSpyReportView !== "function"
              || !window.toggleInfoComptePlusSpyReportView(true)) {
              showNotification("Les rapports sont sauvegardés, mais leur affichage dans les messages a échoué.","error","Spy reports");
              return;
          }
          showNotification(`${deleteTargets.length} rapport(s) supprimé(s) après sauvegarde. Appuyez sur T pour revenir aux messages.`,"success","Spy reports");
      } catch (error) {
          console.error("Échec du traitement des rapports d'espionnage.", error);
          showNotification("Le traitement des rapports d'espionnage a été interrompu. Consultez la console pour le détail.","error","Spy reports");
      } finally {
          spyReportProcessing = false;
      }
  }

  window.getInfoComptePlusSpyReportState = function() {
      const store = getSpyReportStore();
      const expiredCounts = {};
      SPY_REPORT_CATEGORY_NAMES.forEach(category => {
          expiredCounts[category] = store
              ? store.reports.filter(report => report.category === category && isSpyReportExpired(report)).length
              : 0;
      });
      return {
          visible: spyReportsVisible,
          rows: store ? getSpyReportDisplayRows(store) : [],
          sortByCategory: store && store.sortByCategory && typeof store.sortByCategory === "object"
              ? store.sortByCategory
              : {},
          expiredCounts
      };
  };
  window.setInfoComptePlusSpyReportsVisible = function(visible) {
      spyReportsVisible = Boolean(visible);
  };
  window.deleteInfoComptePlusSpyReport = function(reportKey) {
      const store = getSpyReportStore();
      if (!store) return false;
      const remainingReports = store.reports.filter(report => report.key !== reportKey);
      if (remainingReports.length === store.reports.length) return false;
      store.reports = remainingReports;
      return persistSpyReportStore(store, "Impossible de supprimer un rapport d'espionnage.");
  };
  window.deleteInfoComptePlusSpyReportCategory = function(category, expiredOnly) {
      if (!SPY_REPORT_CATEGORY_NAMES.includes(category)) {
          console.error(`Catégorie de rapports invalide : ${category}`);
          showNotification("Catégorie de rapports invalide.","error","Spy reports");
          return null;
      }
      const store = getSpyReportStore();
      if (!store) return null;
      const now = Date.now();
      const removedReports = store.reports.filter(report =>
          report.category === category && (!expiredOnly || isSpyReportExpired(report, now))
      );
      if (removedReports.length === 0) return 0;
      const removedKeys = new Set(removedReports.map(report => report.key));
      store.reports = store.reports.filter(report => !removedKeys.has(report.key));
      return persistSpyReportStore(store, "Impossible de supprimer des rapports d'espionnage.")
          ? removedReports.length
          : null;
  };
  window.setInfoComptePlusSpyReportSort = function(category, field, direction) {
      const sortableFields = ["resourcesTotal", "metal", "crystal", "deuterium", "age"];
      if (!SPY_REPORT_CATEGORY_NAMES.includes(category)
          || !sortableFields.includes(field)
          || !["asc", "desc"].includes(direction)) {
          console.error("Paramètres de tri des rapports invalides.", { category, field, direction });
          showNotification("Paramètres de tri invalides.","error","Spy reports");
          return false;
      }
      const store = getSpyReportStore();
      if (!store) return false;
      if (!store.sortByCategory || typeof store.sortByCategory !== "object") {
          store.sortByCategory = {};
      }
      store.sortByCategory[category] = { field, direction };
      return persistSpyReportStore(store, "Impossible de mémoriser le tri des rapports.");
  };

  window.getInfoComptePlusFleetSelection = function(report) {
      const liveSelection = getSpyReportFleetSelection(report);
      if (Object.keys(liveSelection).length > 0) return liveSelection;
      return report.fleetToSend || {};
  };

  if (!window.infoComptePlusKeyboardInstalled) {
    window.infoComptePlusKeyboardInstalled = true;
    window.addEventListener("keydown", function(e) {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.repeat) return;
        var char = e.which || e.keyCode;
        if (!char) return;
        switch (char) {
            case 46: // Delete
                //console.log("currentPage: "+currentPage);
                if (currentPage=="trader") {
                    if (document.querySelector("a.pay")!=null) document.querySelector("a.pay").style = "position:absolute;top:40px;left:410px;width:100px;";
                    if (document.querySelector("div.left_content")!=null) document.querySelector("div.left_content").innerHTML="<div class=\"hclock\" style=\"color:yellow;margin-left:20px;\">00.00.0000 <span>00:00:00</span></div><div class=\"hclockspot\" style=\"color:#99CC00;margin-left:20px;margin-top:3px;\">HH:mm:ss</div>"+document.querySelector("div.left_content").innerHTML;
                    setInterval(refreshOgClock, 147);

                    cAdditionalData.Status="Status"
                    cAdditionalData.Item="Item"
                    cAdditionalData.targetTiming="Target"
                    cAdditionalData.BidingCost="BidingCost"
                    cAdditionalData.NumberOfBids="NumberOfBids"
                    cAdditionalData.LastBider="LastBider"
                    cAdditionalData.LastRefresh="LastRefresh"

                    if (document.querySelector("div.left_box div.left_header h2")!=null)
                    {
                        cAdditionalData.Status = document.querySelector("div.left_box div.left_header h2").innerHTML;
                        if (cAdditionalData.Status=="Vente terminée" || cAdditionalData.Status=="Auction completed")
                            cAdditionalData.Status="Closed";
                        else
                            cAdditionalData.Status = "Opened";
                    }
                    if (document.querySelector("div.left_content div.image_140px img")!=null) {
                        cAdditionalData.Item = document.querySelector("div.left_content div.image_140px img").alt;
                        switch (cAdditionalData.Item ) {
                            case "Booster de métal en or": cAdditionalData.Item = "Metal 30%"; break;
                            case "Booster de deutérium en or": cAdditionalData.Item = "Deut 30%"; break;
                            case "Booster de cristal en or": cAdditionalData.Item = "Cristal 30%"; break;
                            case "Booster de métal en argent": cAdditionalData.Item = "Metal 20%"; break;
                            case "Booster de deutérium en argent": cAdditionalData.Item = "Deut 20%"; break;
                            case "Booster de cristal en argent": cAdditionalData.Item = "Cristal 20%"; break;
                            case "Booster de métal en bronze": cAdditionalData.Item = "Metal 10%"; break;
                            case "Booster de deutérium en bronze": cAdditionalData.Item = "Deut 10%"; break;
                            case "Booster de cristal en bronze": cAdditionalData.Item = "Cristal 10%"; break;
                            case "Boosteur de métal en platine": cAdditionalData.Item = "Metal 40%"; break;
                            case "Booster de deutérium en platine": cAdditionalData.Item = "Deut 40%"; break;
                            case "Booster de cristal en platine": cAdditionalData.Item = "Cristal 40%"; break;
                            case "Boosteurs d`énergie en bronze": cAdditionalData.Item = "Energy 20%"; break;
                            case "Boosteurs d`énergie en argent": cAdditionalData.Item = "Energy 40%"; break;
                            case "Boosteurs d`énergie en or": cAdditionalData.Item = "Energy 60%"; break;
                            case "Boosteurs d`énergie en platine": cAdditionalData.Item = "Energy 80%"; break;
                            case "NEWTRON en bronze": cAdditionalData.Item = "Research 30mn"; break;
                            case "NEWTRON en argent": cAdditionalData.Item = "Research 2h"; break;
                            case "NEWTRON en or": cAdditionalData.Item = "Research 6h"; break;
                            case "NEWTRON en platine": cAdditionalData.Item = "Research 1j"; break;
                            case "KRAKEN en bronze": cAdditionalData.Item = "Building 30mn"; break;
                            case "KRAKEN en argent": cAdditionalData.Item = "Building 2h"; break;
                            case "KRAKEN en or": cAdditionalData.Item = "Building 6h"; break;
                            case "KRAKEN en platine": cAdditionalData.Item = "Building 1j"; break;
                            case "DETROID en bronze": cAdditionalData.Item = "Shipyard 30mn"; break;
                            case "DETROID en argent": cAdditionalData.Item = "Shipyard 2h"; break;
                            case "DETROID en or": cAdditionalData.Item = "Shipyard 6h"; break;
                            case "DETROID en platine": cAdditionalData.Item = "Shipyard 1j"; break;
                            default : break;
                        }
                    }
                    if (document.querySelector("div.left_content p.auction_info span span")!=null)
                        cAdditionalData.targetTiming = document.querySelector("div.left_content p.auction_info span span").innerHTML.replace("approx. ", "").replace("m","");
                    if (document.querySelector("div.left_content div.currentSum")!=null)
                        cAdditionalData.BidingCost = document.querySelector("div.left_content div.currentSum").innerHTML;
                    if (document.querySelector("div.left_content div.numberOfBids")!=null)
                        cAdditionalData.NumberOfBids = document.querySelector("div.left_content div.numberOfBids").innerHTML;
                    if (document.querySelector("div.left_content a.currentPlayer")!=null)
                        cAdditionalData.LastBider  = document.querySelector("div.left_content a.currentPlayer").innerHTML.trim();
                    const now = new Date();
                    let spotTiming=30;
                    if (cAdditionalData.Status == "Opened") {
                        spotTiming= parseInt(cAdditionalData.targetTiming,10) + now.getMinutes()-5-1;
                        cAdditionalData.targetTiming=String(now.getHours()).padStart(2, '0')+":"+String(spotTiming).padStart(2, '0')+":30";
                    }
                    else {
                        spotTiming= 30;
                        let spothour =now.getHours()+1;
                        if (spothour==24)
                            spothour=0;
                        cAdditionalData.targetTiming=String(spothour).padStart(2, '0')+":"+String(spotTiming).padStart(2, '0')+":00";
                    }

                    cAdditionalData.LastRefresh = getCurrentTimeFormatted("2");

                    /*console.log("cItem: " + cAdditionalData.Item);
                console.log("cStatus: " + cAdditionalData.Status);
                console.log("ctargetTiming: " + cAdditionalData.targetTiming);
                console.log("cBidingCost: " + cAdditionalData.BidingCost + " (" + cAdditionalData.NumberOfBids + ")");
                console.log("cLastBider: " + cAdditionalData.LastBider );
                console.log("cLastRefresh: " + cAdditionalData.LastRefresh);
                */

                    window.OGInfoCompteStorage.set("OGInfoCompte.DataComplement.Data", cAdditionalData);

                }
                break;
            case 36: // Home
                if (currentPage=="trader") {

                }
                break;
            case 65: // a
                //console.log("Page: " + currentPage);
                if (currentPage=="trader")
                    document.querySelector("a.js_sliderMetalMax").click();
                else
                    if (currentPage=="messages") {
                        let cssToAdd =".cards-row{width:670px;display:flex;gap:5px;flex-wrap:wrap;border:1px solid #666;background: #2b2b2b;}.target-card{position:relative;border:2px solid #666;border-radius:12px;width:82px;background:linear-gradient(145deg,#383838,#404040);box-shadow:0 3px 8px rgba(0,0,0,.4);overflow:hidden}.target-meta,.time-label{display:flex;position:absolute}.target-card.time-ok{border-color:#28a745}.target-card.time-medium{border-color:#fd7e14}.target-card.time-height{border-color:#ffc107}.target-card.time-expired{border-color:#666}.target-card.time-alert{border-color:#6c0f11}.target-meta{top:0;left:0;right:0;justify-content:space-between;align-items:center;padding:4px 6px;background:linear-gradient(180deg,#3b3b3b,#141e26);border-bottom:1px solid #555;z-index:10;gap:4px}.actions-left{display:flex;gap:4px}.square-btn{width:20px;height:20px;display:flex;align-items:center;justify-content:center;border:1px solid #292c32;border-radius:6px;font-size:.75em;text-decoration:none;background:linear-gradient(145deg,#505050,#585858);color:#e0e0e0;transition:background .2s,transform .2s}.square-btn:hover{background:linear-gradient(145deg,#606060,#686868);transform:scale(1.1)}.time-label{font-size:.56em;font-weight:700;width:12px;height:12px;align-items:center;justify-content:center;border:1px solid #f90;border-radius:2px;padding:0;background:#232323;color:#f90;top:2px;right:2px;pointer-events:none;z-index:12}.target-main{display:block;text-decoration:none;color:inherit;padding:35px 5px 5px;background:#2b3645;transition:background .2s;position:relative;height:21px;border-radius:0 0 12px 12px}.target-main:hover{background:#344055}.target-main>div{margin:0;text-align:left;padding-left:1px;font-size:.76em;line-height:1em}.target-gain{color:#3cc}.target-ships{color:#6c6}.target-coords{color:#c6c;display:none}.target-main:hover .target-coords,.target-ships{display:block}.target-main:hover .target-ships{display:none}.status-label{position:absolute;top:16px;right:0;border:none;border-radius:5px;padding:1px;background:0 0;font-size:.65em;text-align:center;pointer-events:none;z-index:11}.statusplayer-A{color:orange}.statusplayer-s{color:red}.statusplayer-n{color:#0f0}.statusplayer-o{color:#ff00ff}.statusplayer-v{color:#0ff}.statusplayer-b{color:#fff;text-decoration:line-through}.statusplayer-I,.statusplayer-i{color:gray}.statusplayer-hp{color:#ff0}";
                        const data = { "legend": {
                            "statusplayer": {
                                "A": "Administrator",
                                "s": "Stronger player",
                                "n": "Weaker player (newbie)",
                                "o": "Outlaw (temporary)",
                                "v": "Vacation mode",
                                "b": "Banned",
                                "i": "7 day inactive",
                                "I": "28 day inactive",
                                "hp": "Honorable target"
                            },
                            "status": {
                                "⚔️": "Target available for attack",
                                "💥": "Target has been attacked",
                                "⏳": "Target is waiting",
                                "❌": "Target expired",
                                "❓": "Unknown target"
                            },
                            "statuslabel": {
                                "AttackInProgress": "Target currently being attacked",
                                "Attacked": "Target has already been attacked",
                                "Waiting": "Target is in waiting state",
                                "Expired": "Target has expired",
                                "Unkown": "Target status unknown"
                            },
                            "timestatus": {
                                "ok": "Elapsed time ≤ 15 min",
                                "medium": "Elapsed time ≤ 30 min",
                                "height": "Elapsed time ≤ 45 min",
                                "expired": "Elapsed time > 45 min",
                                "alert": "Target has defenses (defship > 0)"
                            },
                            "defship": {
                                "0": "No defenses",
                                "positive number": "Weight of defenses present"
                            }
                        }, "targets" : generateRandomData() };
                        // Génération
                        const targets = data.targets;

                        // Tri par gain décroissant
                        targets.sort((a, b) => b.gainNumeric - a.gainNumeric);

                        // Supprimer la propriété temporaire gainNumeric pour le JSON final
                        targets.forEach(t => delete t.gainNumeric);
                        data.targets=targets;

                        if(document.querySelector("div.Spy2Content"))
                             document.querySelector("div.Spy2Content").remove();
                        if (document.querySelectorAll("div#messagecontainercomponent")!=null) {
                             let divcontainer=  document.createElement("div");
                             divcontainer.innerHTML='<div class="Spy2Content" style="display:flex;justify-content: left;padding: 0px;margin:0px;"><div class="cards-row"></div></div>';
                             document.querySelector("div#messagecontainercomponent").insertBefore(divcontainer,document.querySelector("div.content"));
                            const card = document.querySelector('.cards-row');
                            // Récupérer les styles appliqués
                            let styles = window.getComputedStyle(card);
                            // Exemple : vérifier la couleur de fond
                            //console.log(styles.backgroundColor);
                            if(styles.backgroundColor=="rgba(0, 0, 0, 0)") {
                                const style = document.createElement('style');
                                style.textContent = `${cssToAdd}`;
                                document.head.appendChild(style);
                                styles = window.getComputedStyle(card);
                                //console.log("new "+styles.backgroundColor);
                            }

                            let container = document.querySelector('div.Spy2Content div.cards-row');

                            data.targets.forEach(target => {
                                const card = document.createElement('div');
                                card.className = `target-card time-${target.timestatus}`;

                                card.innerHTML = `
      <div class="target-meta">
        <div class="actions-left">
          <a class="square-btn" href="${target.linkattack}">⚔️</a>
          <a class="square-btn" href="${target.linkspy}">👁️</a>
        </div>
        <div class="time-label">${target.elapsedtime}</div>
        <div class="status-label">${target.status}</div>
      </div>
      <a class="target-main" href="${target.linkattack}">
        <div class="target-gain">${target.gain} <span class="statusplayer-${target.statusplayer}">(${target.statusplayer})</span></div>
        <div class="target-coords">${target.coords}</div>
        <div class="target-ships">${target.ships}</div>
      </a>
    `;
                                container.appendChild(card);
                            });

                         }
                    }
                break;
            case 71: //g
                 if (currentPage=="fleetdispatch"){
                        let m = {
                            //"FleetMoon":       [LF, HF, CR,   BS,   BC,   BB,  DSR, DS, RP,  EXP,  SC,    LC, CS,  REC,  PRB],
                            "FleetMoon":       [100, 100, 10,   10,   10,   10,  10, 0, 20,  10,  0,    0, 0,  0,  100],
                            "FleetPlanet":     [100, 100, 10,   10,   10,   10,  10, 0, 20, 100,  0, 6000, 999, 120, 1000]//,
                            //"FleetFound":      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
                        };
                        const frm=document.forms["shipsChosen"];
                        const units = ["fighterLight", "fighterHeavy", "cruiser", "battleship", "interceptor","bomber", "destroyer", "deathstar", "reaper", "explorer","transporterSmall", "transporterLarge", "colonyShip", "recycler", "espionageProbe"];
                        m.FleetFound = units.map(name => {
                            const el = document.querySelector(`#shipsChosen span.${name} span.stockAmount`);
                            if (!el) return 0;
                            let raw = el.textContent.trim().replace(/\./g, "");
                            raw = raw.replace(/\,/g, "");
                            return parseInt(raw, 10) || 0;
                        });

                        m.FleetCalculated = m.FleetFound.map((val, i) => {
                            let diff = val;
                            return diff < 0 ? 0 : (val || 0);
                        });
                        //console.log(m.FleetCalculated);
                        units.forEach((name, i) => {
                            const input = document.querySelector(`#shipsChosen input[name="${name}"]`);
                            if (input) {
                                input.focus();
                                input.click();

                                // Donner une valeur (ex: un nombre aléatoire ou l'index)
                                if (m.FleetCalculated[i]==0)
                                    input.value = "";
                                else
                                    input.value = m.FleetCalculated[i];
                                // Déclencher un événement 'input' (comme si l'utilisateur avait tapé)
                                input.dispatchEvent(new Event("input", { bubbles: true }));

                            }

                        });
                        document.activeElement.blur();
                        if (document.querySelector("div.ogl-dest a.ogl-planet-icon")!=null)
                            document.querySelector("div.ogl-dest a.ogl-planet-icon").click();

                        if (document.querySelector("div#missionsDiv")!=null) {
                            //document.querySelector("div.ogl-fleetSpeed [data-step=\"10\"]").classList.toggle('ogl-active');
                            //document.querySelector("div#missionsDiv div.ogl-mission-4").classList.toggle('ogl-active');
                            if (document.querySelector("a#continueToFleet2")!=null)
                                document.querySelector("a#continueToFleet2").click();
                        }
                }
                break;
            case 72: //h
                console.log(currentPage);
                if (currentPage=="shipyard"){
                    if (document.querySelector("div.information table.combat_unit_details tbody tr.cargo_capacity td span")!=null) {
                        console.log(document.querySelector("div.information table.combat_unit_details tbody tr.cargo_capacity td span").innerHTML);
                        let Storage={ StorageLC : 0, KeyTime : GetTimeObject()};
                        const spanStorage =  document.querySelector("div.information table.combat_unit_details tbody tr.cargo_capacity td span").innerHTML;
                        let stStorage=spanStorage.trim().replace(/\./g, "");
                        stStorage = stStorage.replace(/\,/g, "");
                        Storage.StorageLC = toIntOrZero(stStorage);
                        window.OGInfoCompteStorage.set("OGInfoCompte.DataComplement.DataStorage", Storage);
                        showNotification("Storage set to : <br>StorageLC: "+Storage.StorageLC +"<br>"+Storage.KeyTime ,"info","Storage");
                    }
                }
                else
                    if (currentPage=="fleetdispatch"){
                        captureFleetSlotCapacities();

                    }
                    else
                        if (currentPage=="overview"){
                            let LstPlanets={ Planets : [], Moons : [], KeyTime : GetTimeObject()};
                            let ActivePM ={Planet :-1 , Moon:-1, KeyTime : GetTimeObject()};
                            /*if (document.querySelectorAll("div#planetList div.smallplanet")!=null) {
                                // get id planet-NNNNNNNN attribute
                                // get hightlightPlanet class
                                if (document.querySelectorAll("div#planetList div.smallplanet a.moonlink")!=null) {
                                    // get href => get cp=NNNNNNNN
                                    // get hightlighMoon class from  div.smallplanet
                                }
                            }*/
                            if (document.querySelectorAll("div#planetList div.smallplanet:not(.ogl-summary)")!=null) {
                                document.querySelectorAll("#planetList .smallplanet:not(.ogl-summary)").forEach((div, index) => {
                                // Récupère l'identifiant CP de la planète
                                let planetId = div.id.replace("planet-", "");
                                LstPlanets.Planets.push(planetId);

                                // Vérifie s'il existe un lien vers la lune
                                let moonLink = div.querySelector("a.moonlink");
                                if (moonLink) {
                                    // extrait le cp du href (paramètre cp=nnnnnnnn)
                                    let url = new URL(moonLink.href);
                                    let cp = url.searchParams.get("cp");
                                    LstPlanets.Moons.push(cp);
                                } else {
                                    LstPlanets.Moons.push(0);
                                }
                                // Vérifie si cette planète est active
                                if (div.classList.contains("hightlightPlanet")) {
                                    ActivePM.Planet = index;
                                } else if (div.classList.contains("hightlightMoon")) {
                                    ActivePM.Moon = index;
                                }
                            });
                            }
                        window.OGInfoCompteStorage.set("OGInfoCompte.DataComplement.ListPlanets", LstPlanets);
                        window.OGInfoCompteStorage.set("OGInfoCompte.DataComplement.ActivePM", ActivePM);
                        showNotification("ListPlanet and ActivePM set to : <br>(Planet,Moons): "+LstPlanets.Planets.length + ","+ LstPlanets.Moons.filter(cp => cp !== 0).length +"<br>ActivePM:"+ ActivePM.Planet+","+ActivePM.Moon+"<br>"+ActivePM.KeyTime ,"info","Storage");
                        // console.log(ActivePM);
                        // console.log(LstPlanets);
                        }
                break;
            //case 82: //r
            //    break;
            case 80: //p
                break;
            case 77: //m
                prefixSpyTablePlayersWithMineLevels();
                break;
            case 84: //t
                if (currentPage=="messages") {
                    toggleSpyReportList();
                }
                break;
            case 69: //e
                clickFirstSpyMessageOption("icon_eye");
                break;
            case 68: //d
                clickFirstSpyMessageOption("icon_trash");
                break;
            case 70: //f
                break;
            case 78: //n
                if (currentPage=="messages") {
                    processSpyReports();
                }
                break;
            case 86: //v
                break;
            case 66: //b
                break;
            case 90: // z
                if (currentPage=="trader")
                    document.querySelector("a.js_sliderMetalMore").click();
                 else
                    if (currentPage=="messages") {
                        if (document.querySelectorAll("div.messagesHolder div.msg")!=null) {
                            let msgdivs=document.querySelectorAll("div.messagesHolder div.msg");
                            let result = {};
                            result["messages"] = [];

                            msgdivs.forEach((div, index) => {
                                let divraw = div.firstElementChild;
                                const key = div.attributes["data-msg-id"].value || `${index + 1}`;
                                let resultall={key : key,values : generateJSONFromDiv(div,""),rawvalues : generateJSONFromDiv(divraw,"")};
                                result["messages"].push(resultall);
                            });

                        console.log(result);
                        }
                    }
                else
                    //console.log("currentPage: "+currentPage);
                if (currentPage=="fleetdispatch"){
                    let m = {
                        "FleetSign":       ["LF", "HF", "CR",   "BS",   "BC",   "BB",  "DSR", "DS", "RP",  "EXP",  "SC",  "LC", "CS",  "REC",  "PRB"],
                        "FleetUnits":      ["fighterLight", "fighterHeavy", "cruiser", "battleship", "interceptor","bomber", "destroyer", "deathstar", "reaper", "explorer","transporterSmall", "transporterLarge", "colonyShip", "recycler", "espionageProbe"],
                        "Fleetreset":      [0, 0, 0,   0,   0,   0,  0, 0, 0,  0,  0,    0, 0,  0,  0],
                        "FleetMoon":       [100, 100, 10,   10,   10,   10,  10, 0, 20,  10,  0,    0, 0,  0,  100],
                        "FleetPlanet":     [100, 100, 10,   10,   10,   10,  10, 0, 20, 100,  0, 6000, 999, 120, 1000]//,
                        //"FleetFound":      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
                    };
                    const frm=document.forms["shipsChosen"];
                    const units = m.FleetUnits; // ["fighterLight", "fighterHeavy", "cruiser", "battleship", "interceptor","bomber", "destroyer", "deathstar", "reaper", "explorer","transporterSmall", "transporterLarge", "colonyShip", "recycler", "espionageProbe"];
                     m.FleetFound = units.map(name => {
                         const el = document.querySelector(`#shipsChosen span.${name} span.stockAmount`);
                         if (!el) return 0;
                         let raw = el.textContent.trim().replace(/\./g, "");
                         raw = raw.replace(/\,/g, "");
                         return parseInt(raw, 10) || 0;
                     });

                    m.FleetCalculated = m.FleetFound.map((val, i) => {
                    let diff = val - ((m.FleetMoon[i] || 0) + (m.FleetPlanet[i] || 0));
                    return diff < 0 ? 0 : diff;
                    });
                    //console.log(m.FleetCalculated);
                     units.forEach((name, i) => {
                         const input = document.querySelector(`#shipsChosen input[name="${name}"]`);
                         if (input) {
                             input.focus();
                             input.click();

                             // Donner une valeur (ex: un nombre aléatoire ou l'index)
                             if (m.FleetCalculated[i]==0)
                                 input.value = "";
                            else
                                 input.value = m.FleetCalculated[i];
                             // Déclencher un événement 'input' (comme si l'utilisateur avait tapé)
                             input.dispatchEvent(new Event("input", { bubbles: true }));

                         }

                     });
                    document.activeElement.blur();
                    if (document.querySelector("div.ogl-dest a.ogl-moon-icon")!=null)
                      document.querySelector("div.ogl-dest a.ogl-moon-icon").click();

                    if (document.querySelector("div#missionsDiv")!=null) {
                            //document.querySelector("div.ogl-fleetSpeed [data-step=\"10\"]").classList.toggle('ogl-active');
                            //document.querySelector("div#missionsDiv div.ogl-mission-4").classList.toggle('ogl-active');
                            if (document.querySelector("a#continueToFleet2")!=null)
                                document.querySelector("a#continueToFleet2").click();
                        }
                }
                break;
            case 81: // q
                //document.querySelector("a.js_sliderCrystalMax").click();
                if (currentPage=="trader") {
                    clearInterval(IdStartRefresh);
                    document.querySelector("div.hclock1").remove();
                }
                else if (currentPage=="messages") {
                    selectSecondWaveSpyFleet();
                }
                else
                    if (currentPage=="fleetdispatch"){
                        let m = {
                            //"FleetMoon":       [LF, HF, CR,   BS,   BC,   BB,  DSR, DS, RP,  EXP,  SC,    LC, CS,  REC,  PRB],
                            "FleetMoon":       [100, 100, 10,   10,   10,   10,  10, 0, 20,  10,  0,    0, 0,  0,  100],
                            "FleetPlanet":     [100, 100, 10,   10,   10,   10,  10, 0, 20, 100,  0, 6000, 999, 120, 1000]//,
                            //"FleetFound":      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
                        };
                        const frm=document.forms["shipsChosen"];
                        const units = ["fighterLight", "fighterHeavy", "cruiser", "battleship", "interceptor","bomber", "destroyer", "deathstar", "reaper", "explorer","transporterSmall", "transporterLarge", "colonyShip", "recycler", "espionageProbe"];
                        m.FleetFound = units.map(name => {
                            const el = document.querySelector(`#shipsChosen span.${name} span.stockAmount`);
                            if (!el) return 0;
                            let raw = el.textContent.trim().replace(/\./g, "");
                            raw = raw.replace(/\,/g, "");
                            return parseInt(raw, 10) || 0;
                        });

                        m.FleetCalculated = m.FleetFound.map((val, i) => {
                            let diff = val-(m.FleetMoon[i] || 0);
                            return diff < 0 ? 0 : (m.FleetMoon[i] || 0);
                        });
                        //console.log(m.FleetCalculated);
                        units.forEach((name, i) => {
                            const input = document.querySelector(`#shipsChosen input[name="${name}"]`);
                            if (input) {
                                input.focus();
                                input.click();

                                // Donner une valeur (ex: un nombre aléatoire ou l'index)
                                if (m.FleetCalculated[i]==0)
                                    input.value = "";
                                else
                                    input.value = m.FleetCalculated[i];
                                // Déclencher un événement 'input' (comme si l'utilisateur avait tapé)
                                input.dispatchEvent(new Event("input", { bubbles: true }));

                            }

                        });
                        document.activeElement.blur();
                        if (document.querySelector("div.ogl-dest a.ogl-moon-icon")!=null)
                            document.querySelector("div.ogl-dest a.ogl-moon-icon").click();

                        if (document.querySelector("div#missionsDiv")!=null) {
                            //document.querySelector("div.ogl-fleetSpeed [data-step=\"10\"]").classList.toggle('ogl-active');
                            //document.querySelector("div#missionsDiv div.ogl-mission-4").classList.toggle('ogl-active');
                            if (document.querySelector("a#continueToFleet2")!=null)
                                document.querySelector("a#continueToFleet2").click();
                        }
                }
                break;
            case 83: // s
                //document.querySelector("a.js_sliderCrystalMore").click();
                if (currentPage=="trader")
                    CreateAdditionalContent();
                break;
            case 87: // w
                //console.log("currentPage: "+currentPage);
                if (currentPage=="trader")
                   document.querySelector("a.js_sliderDeuteriumMax").click();
                else
                    if (currentPage=="fleetdispatch") {
                        if (document.querySelector("div.ogl-fleetSpeed")!=null) {
                            //document.querySelector("div.ogl-fleetSpeed [data-step=\"10\"]").classList.toggle('ogl-active');
                            document.querySelector("div.ogl-fleetSpeed [data-step=\"3\"]").click(); //classList.toggle('ogl-active');
                            if (document.querySelector("a#continueToFleet2")!=null)
                                document.querySelector("a#continueToFleet2").click();
                        }
                    }
                else
                    if (currentPage=="galaxy") {
                        const galaxyInput = document.getElementById("galaxy_input");
                        const systemInput = document.getElementById("system_input");
                        const G = galaxyInput ? Number(galaxyInput.value) || 1 : 1;
                        const S = systemInput ? Number(systemInput.value) || 1 : 1;
                        if (ScanAndPrepareIna(G, S))
                            SendSpyProbes();

					}
                else
                    if (currentPage=="messages") {
                        let d;
                        let maxFleetSlots=0;
                        let maxExpeditionsSlots=0;

                        d = window.OGInfoCompteStorage.getFleetSlotCapacities();
                        if (d!=null) {
                            if (d.fleet!=null) maxFleetSlots = d.fleet;
                            if (d.expedition!=null) maxExpeditionsSlots = d.expedition;
                        }
                        if(maxFleetSlots==0)
                            showNotification("maxFleetSlots not defined "+maxFleetSlots,"error","MaxSlot");
                        let fleetList=0;
                        if (document.querySelector("table#eventContent tbody tr.eventFleet")!=null) {
                            if(document.querySelectorAll('table#eventContent tbody tr.eventFleet[data-return-flight="true"], table#eventContent tbody tr.eventFleet[data-mission-type="4"]')!=null)
                            {
                                fleetList=Array.from(document.querySelectorAll('table#eventContent tbody tr.eventFleet[data-return-flight="true"], table#eventContent tbody tr.eventFleet[data-mission-type="4"]')).filter(row => {
                                    const spn = row.querySelector("td.countDown span");
                                    return spn && spn.textContent.trim().toLowerCase()!="done" && spn.textContent.trim().toLowerCase()!="terminé";
                                }).length;

                            }
                        }
                        let FleetSlots = maxFleetSlots - fleetList;
                        if (FleetSlots==0)
                            showNotification("No free Slot!!","error","Attack");
                        else
                        {
                            //console.log("currentPage: "+currentPage);
                            if (document.querySelectorAll('table.ogl-spyTable tbody tr.ogi-attacked')) {
                                document.querySelectorAll('table.ogl-spyTable tbody tr.ogi-attacked')
                                    .forEach(tr => tr.remove());
                            }
                            /*const firstlink = [...document.querySelectorAll('table.ogl-spyTable tbody tr.ogl-marked td.ogl-cargo-choice a')];
                                        if (firstlink) {
                                            let nblinks =firstlink.length;
                                            if (nblinks>0)
                                                firstlink[0].click();
                                        }
                                        */
                            const firstlink = document.querySelector('table.ogl-spyTable tbody tr.ogl-marked td.ogl-cargo-choice a');
                            if (firstlink) {
                                firstlink.click();
                            }
                            else
                                showNotification("No Position Toattack ","error","Attack");
                        }
                    }
                break;
            case 88: // x
                  //console.log("currentPage: "+currentPage);
                if (currentPage=="trader")
                  document.querySelector("a.js_sliderDeuteriumMore").click();
                else
                  if (currentPage=="fleetdispatch") {
                      if (document.querySelector("div a#sendFleet")!=null) {
                            document.querySelector("div a#sendFleet").click();
                        }

                    }
                    else
                        if (currentPage=="galaxy") {
                               SendSpyProbes();
                            }
                break;
            case 82: //r
                if (currentPage=="trader")
                    document.querySelector("a.pay").click();
                break;
            case 13: //enter
                //console.log("currentPage: "+currentPage);
                if (currentPage=="trader")
                   document.querySelector("a.pay").click();
                break;
            //case 97: // 1 numpad
            default: break;
        }
        return;
    }, true);
  }
    // Call creating additional content
    //CreateAdditionalContent();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeInfoComptePlus, { once: true });
} else {
    initializeInfoComptePlus();
}



  if (window.apiMonitorInstalled) return;
  window.apiMonitorInstalled = true;

  const SCRIPT_VERSION = window.OGInfoCompteStorage.version;
  const SCRIPT_VERSION_DATE = window.OGInfoCompteStorage.versionDate;
  const STORAGE_KEY = "OGInfoCompte.MonitorApi.Enabled";
  const PANEL_VISIBILITY_STORAGE_KEY = "OGInfoCompte.MonitorApi.PanelVisible";
  const ACTIVITY_STORAGE_KEY = "apiMonitorActivityStateV2";
  const ACTIVITY_RESOURCE_SUMMARY_KEY = "apiMonitorActivityResourcesV1";
  const SLOTS_MONITOR_STORAGE_KEY = "apiMonitorSlotsEnabledV1";
  const DATA_SCAN_STORAGE_KEY = "apiMonitorDataScanStateV1";
  const DATA_SCAN_GALAXY_STORAGE_PATH = "OGInfoCompte.DataScan.OGNumGalaxy";
  const DATA_SCAN_SYSTEM_STORAGE_PATH = "OGInfoCompte.DataScan.OGNumSystem";
  const DATA_TARGETS_STORAGE_PATH = "OGInfoCompte.Targets";
  const ACTIVITY_MIN_DELAY_STORAGE_KEY = "OGInfoCompte.MonitorApi.ActivityMinDelay";
  const DEFAULT_ACTIVITY_MIN_DELAY = 200;
  const MAX_ACTIVITY_MIN_DELAY = 2147483147;
  const DEFAULT_DATA_REFRESH = 200;
  const MAX_DATA_REFRESH = 2147483147;
  const IDLE_DELAY = 2000;
  const FLEET_REFRESH_INTERVAL = 5793;

  const missionTypes = {
    "1": "Attack",
    "2": "ACS Attack",
    "3": "Transport",
    "4": "Deployment",
    "5": "ACS Hold",
    "6": "Espionage",
    "7": "Colonization",
    "8": "Recycler",
    "9": "Moon Destruction",
    "10": "Interplanetary Missile Attack",
    "15": "Expedition"
  };

  let enabled = window.OGInfoCompteStorage.get(STORAGE_KEY) !== false;
  let activityMinDelay = DEFAULT_ACTIVITY_MIN_DELAY;
  const savedActivityMinDelay = window.OGInfoCompteStorage.get(ACTIVITY_MIN_DELAY_STORAGE_KEY);
  if (savedActivityMinDelay !== null) {
    const parsedActivityMinDelay = Number(savedActivityMinDelay);
    if (Number.isSafeInteger(parsedActivityMinDelay)
        && parsedActivityMinDelay >= 0
        && parsedActivityMinDelay <= MAX_ACTIVITY_MIN_DELAY) {
      activityMinDelay = parsedActivityMinDelay;
    } else {
      console.error("La valeur minimale du délai Activity mémorisée est invalide.");
      showNotification("La valeur minimale du délai Activity mémorisée est invalide ; valeur par défaut rétablie.", "error", "Activity");
      window.OGInfoCompteStorage.remove(ACTIVITY_MIN_DELAY_STORAGE_KEY);
    }
  }
  const savedPanelVisibility = window.OGInfoCompteStorage.get(PANEL_VISIBILITY_STORAGE_KEY);
  let panelVisible = savedPanelVisibility === null
    ? enabled
    : savedPanelVisibility === true;
  let pending = 0;
  let pageRequestsPending = 0;
  let slotsUiReady = false;
  let ok = 0;
  let ko = 0;
  let generation = 0;
  let idleTimer = null;
  let detailsVisible = true;
  let lastFleetRefresh = null;
  let slotCapacities = { fleet: null, expedition: null };
  let slotsRefreshInterval = null;
  let slotsRefreshIndicatorTimer = null;
  let slotCapacityWarningShown = false;
  let dataScanRunId = 0;
  let dataScanTimer = null;
  let dataScanTimerResolve = null;
  let dataScanRunner = false;
  let dataScanStartedAt = null;
  let dataScanWaitMs = 0;
  let dataScanElapsedInterval = null;
  let messageHolderForReports = null;
  let spyReportViewElement = null;
  let spyMessagesOriginalStyles = null;
  const SPY_REPORT_TAB_CATEGORIES = ["EnnemySpy", "Target1", "Target2", "Target3", "Target4"];
  const SPY_REPORT_SELECTED_CATEGORY_KEY = "OGInfoCompte.DataComplement.SpyReportSelectedCategory";
  let selectedSpyReportCategory = "Target1";
  try {
    const savedCategory = window.OGInfoCompteStorage.get(SPY_REPORT_SELECTED_CATEGORY_KEY);
    if (SPY_REPORT_TAB_CATEGORIES.includes(savedCategory)) {
      selectedSpyReportCategory = savedCategory;
    }
  } catch (error) {
    console.error("Impossible de lire l'onglet de rapports mémorisé.", error);
  }

  // Création du panneau
  const panel = document.createElement("div");

  Object.assign(panel.style, {
    position: "fixed",
    top: "10px",
    left: "10px",
    display: panelVisible ? "block" : "none",
    zIndex: "999999",
    background: "linear-gradient(180deg, rgb(67, 95, 146), #1d2430)",
    color: "#fff",
    padding: "10px",
    boxSizing: "border-box",
    borderRadius: "6px",
    border: "1px solid rgba(154, 180, 225, .55)",
    font: "12px Arial, sans-serif",
    width: "170px",
    maxWidth: "95vw",
    maxHeight: "85vh",
    overflowY: "auto",
    boxShadow: "0 2px 12px rgba(67,95,146,.65)"
  });
  panel.style.setProperty("width", "170px", "important");
  panel.style.setProperty("min-width", "170px", "important");

  // En-tête : activation + statut API
  const header = document.createElement("div");

  Object.assign(header.style, {
    display: "flex",
    alignItems: "center",
    gap: "6px"
  });

  const versionLabel = document.createElement("div");
  versionLabel.textContent = `Version ${SCRIPT_VERSION}\nDate : ${SCRIPT_VERSION_DATE}`;
  Object.assign(versionLabel.style, {
    marginBottom: "4px",
    color: "#d9e4f7",
    font: "9px Arial, sans-serif",
    whiteSpace: "pre-line"
  });

  const statusIndicatorGroup = document.createElement("div");
  Object.assign(statusIndicatorGroup.style, {
    position: "absolute",
    top: "4px",
    right: "7px",
    display: "flex",
    alignItems: "center",
    gap: "4px"
  });

  function createStatusIndicator(label) {
    const indicator = document.createElement("span");
    indicator.setAttribute("aria-label", label);
    indicator.title = label;
    Object.assign(indicator.style, {
      display: "block",
      width: "12px",
      height: "12px",
      flex: "0 0 12px",
      borderRadius: "50%",
      border: "1px solid #2b313b",
      background: "#596170",
      boxShadow:
        "inset 1px 1px 2px rgba(255,255,255,.35),"
        + "inset -2px -2px 3px rgba(0,0,0,.55),"
        + "0 1px 2px rgba(0,0,0,.55)",
      transition: "background 200ms ease, box-shadow 200ms ease"
    });
    return indicator;
  }

  const fleetAvailabilityIndicator = createStatusIndicator("Disponibilité des slots de flotte");
  const expeditionAvailabilityIndicator = createStatusIndicator("Disponibilité des slots d'expédition");
  const pageLoadIndicator = createStatusIndicator("État du chargement de la page");
  let pageLoadIndicatorTimer = null;

  function setPageLoadIndicator(state) {
    if (pageLoadIndicatorTimer !== null) {
      clearTimeout(pageLoadIndicatorTimer);
      pageLoadIndicatorTimer = null;
    }

    if (state === "loading") {
      pageLoadIndicator.style.background = "#ff9800";
      pageLoadIndicator.title = "Chargement en cours";
      return;
    }

    if (state === "loaded") {
      pageLoadIndicator.style.background = "#32cd32";
      pageLoadIndicator.title = "Chargement terminé";
      if (slotsUiReady && !slotsToggle.checked) {
        refreshSlotsDisplay();
      }
      pageLoadIndicatorTimer = setTimeout(() => {
        pageLoadIndicator.style.background = "#596170";
        pageLoadIndicator.title = "Chargement terminé";
        pageLoadIndicatorTimer = null;
      }, 200);
      return;
    }

    pageLoadIndicator.style.background = "#596170";
    pageLoadIndicator.title = "Chargement terminé";
  }

  statusIndicatorGroup.append(
    fleetAvailabilityIndicator,
    expeditionAvailabilityIndicator,
    pageLoadIndicator
  );
  panel.appendChild(statusIndicatorGroup);
  if (document.readyState === "complete") {
    setPageLoadIndicator("loaded");
  } else {
    setPageLoadIndicator("loading");
    window.addEventListener("load", () => {
      if (pageRequestsPending === 0) setPageLoadIndicator("loaded");
    }, { once: true });
  }

  const activityRow = document.createElement("div");
  Object.assign(activityRow.style, {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    marginBottom: "6px",
    color: "#fff"
  });
  const activityMinDelayInput = document.createElement("input");
  activityMinDelayInput.type = "number";
  activityMinDelayInput.min = "0";
  activityMinDelayInput.max = String(MAX_ACTIVITY_MIN_DELAY);
  activityMinDelayInput.step = "1";
  activityMinDelayInput.value = String(activityMinDelay);
  activityMinDelayInput.setAttribute("aria-label", "Délai minimal Activity en millisecondes");
  Object.assign(activityMinDelayInput.style, {
    width: "48px",
    boxSizing: "border-box",
    padding: "1px 2px",
    font: "9px Arial, sans-serif"
  });
  activityMinDelayInput.addEventListener("change", () => {
    const value = Number(activityMinDelayInput.value);
    if (activityMinDelayInput.value.trim() === ""
        || !Number.isSafeInteger(value)
        || value < 0
        || value > MAX_ACTIVITY_MIN_DELAY) {
      activityMinDelayInput.value = String(activityMinDelay);
      showNotification(`Entrez un délai minimal entier entre 0 et ${MAX_ACTIVITY_MIN_DELAY} ms.`, "error", "Activity");
      return;
    }

    try {
      window.OGInfoCompteStorage.set(ACTIVITY_MIN_DELAY_STORAGE_KEY, value);
    } catch (error) {
      activityMinDelayInput.value = String(activityMinDelay);
      console.error("Impossible de mémoriser le délai minimal Activity.", error);
      showNotification("Impossible de mémoriser le délai minimal Activity.", "error", "Activity");
      return;
    }
    activityMinDelay = value;
  });

  function createOnOffSwitch(ariaLabel) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    const track = document.createElement("span");
    const thumb = document.createElement("span");

    Object.assign(label.style, {
      display: "inline-flex",
      alignItems: "center",
      gap: "4px",
      cursor: "pointer"
    });
    input.type = "checkbox";
    input.setAttribute("aria-label", ariaLabel);
    Object.assign(input.style, {
      position: "absolute",
      opacity: "0",
      width: "0",
      height: "0"
    });
    Object.assign(track.style, {
      display: "inline-block",
      position: "relative",
      width: "26px",
      height: "14px",
      flex: "0 0 26px",
      borderRadius: "7px",
      background: "#596170",
      border: "1px solid #2b313b",
      boxShadow:
        "inset 1px 1px 2px rgba(255,255,255,.35),"
        + "inset -2px -2px 3px rgba(0,0,0,.55),"
        + "0 1px 1px rgba(255,255,255,.18)",
      transition: "background .15s ease, box-shadow .15s ease"
    });
    Object.assign(thumb.style, {
      position: "absolute",
      top: "50%",
      left: "2px",
      width: "10px",
      height: "10px",
      borderRadius: "50%",
      background: "#fff",
      border: "1px solid rgba(0,0,0,.35)",
      boxShadow:
        "1px 1px 2px rgba(0,0,0,.65),"
        + "-1px -1px 1px rgba(255,255,255,.8)",
      transform: "translateY(-50%)",
      transition: "transform .15s ease, box-shadow .15s ease"
    });
    track.appendChild(thumb);
    label.append(input, track);

    const sync = () => {
      track.style.background = input.checked ? "#32cd32" : "#596170";
      thumb.style.transform = input.checked
        ? "translate(12px, -50%)"
        : "translateY(-50%)";
      thumb.style.boxShadow = input.checked
        ? "1px 1px 2px rgba(0,0,0,.65), -1px -1px 1px rgba(255,255,255,.9)"
        : "1px 1px 2px rgba(0,0,0,.65), -1px -1px 1px rgba(255,255,255,.65)";
    };
    input.addEventListener("change", sync);
    sync();

    return { label, input, sync };
  }

  const activitySwitch = createOnOffSwitch("Activer Activity");
  const activityToggle = activitySwitch.input;
  const activityLabel = activitySwitch.label;
  Object.assign(activityLabel.style, {
    cursor: "pointer"
  });
  activityToggle.addEventListener("change", () => {
    if (activityToggle.checked) {
      startActivity();
    } else {
      stopActivity();
    }
  });
  activityLabel.append(document.createTextNode("Activity"));

  const slotsSwitch = createOnOffSwitch("Activer le comptage des slots");
  const slotsToggle = slotsSwitch.input;
  const slotsLabel = slotsSwitch.label;
  Object.assign(slotsLabel.style, {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    cursor: "pointer"
  });
  try {
    slotsToggle.checked = sessionStorage.getItem(SLOTS_MONITOR_STORAGE_KEY) === "true";
  } catch (error) {
    console.error("Impossible de lire l'état du compteur Slots.", error);
    showNotification("Impossible de lire l'état du compteur Slots.", "error", "Slots");
  }
  const slotsRefreshIndicator = document.createElement("span");
  Object.assign(slotsRefreshIndicator.style, {
    display: "inline-block",
    width: "8px",
    color: "#ff0",
    fontWeight: "bold"
  });
  slotsLabel.append(document.createTextNode("Slots"), slotsRefreshIndicator);

  const localStorageSwitch = createOnOffSwitch("Afficher le contenu du LocalStorage");
  const localStorageToggle = localStorageSwitch.input;
  const localStorageLabel = localStorageSwitch.label;
  Object.assign(localStorageLabel.style, {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    cursor: "pointer"
  });
  localStorageLabel.append(document.createTextNode("LocalStorage"));

  const activityStatus = document.createElement("div");
  Object.assign(activityStatus.style, {
    display: "none",
    marginBottom: "6px",
    color: "#fff",
    font: "10px Arial, sans-serif"
  });
  function setActivityStatus(type, name, delay) {
    const delayLabel = document.createElement("strong");
    delayLabel.textContent = String(delay);
    Object.assign(delayLabel.style, {
      color: "yellow",
      fontWeight: "bold"
    });
    activityStatus.textContent = "";
    activityStatus.append(
      document.createTextNode(`${type === "moon" ? "Moon" : "Planet"} Activity ${name} `),
      delayLabel
    );
    activityStatus.style.display = "block";
  }
  function clearActivityStatus() {
    activityStatus.textContent = "";
    activityStatus.style.display = "none";
  }

  activityRow.append(
    activityLabel,
    document.createTextNode(" ("),
    activityMinDelayInput,
    document.createTextNode(")")
  );

  const slotsRow = document.createElement("div");
  Object.assign(slotsRow.style, {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    marginBottom: "2px",
    color: "#fff"
  });
  slotsRow.appendChild(slotsLabel);
  const localStorageRow = document.createElement("div");
  Object.assign(localStorageRow.style, {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    marginBottom: "2px",
    color: "#fff"
  });
  localStorageRow.appendChild(localStorageLabel);
  slotsToggle.addEventListener("change", () => {
    if (slotsToggle.checked) {
      startSlotsMonitor();
    } else {
      stopSlotsMonitor();
    }
  });

  const localStorageViewer = document.createElement("div");
  localStorageViewer.setAttribute("role", "dialog");
  localStorageViewer.setAttribute("aria-modal", "true");
  localStorageViewer.setAttribute("aria-label", "Contenu du stockage local");
  Object.assign(localStorageViewer.style, {
    display: "none",
    position: "fixed",
    inset: "0",
    zIndex: "1000001",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px",
    boxSizing: "border-box",
    background: "rgba(0,0,0,.72)"
  });

  const localStorageViewerPanel = document.createElement("div");
  Object.assign(localStorageViewerPanel.style, {
    display: "flex",
    flexDirection: "column",
    width: "min(900px, 100%)",
    maxHeight: "85vh",
    overflow: "hidden",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid rgba(154,180,225,.7)",
    borderRadius: "8px",
    background: "linear-gradient(180deg, #29394e, #151c24)",
    color: "#fff",
    font: "12px Arial, sans-serif",
    boxShadow: "0 8px 30px rgba(0,0,0,.75)"
  });

  const localStorageViewerHeader = document.createElement("div");
  Object.assign(localStorageViewerHeader.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "8px"
  });
  const localStorageViewerTitle = document.createElement("strong");
  localStorageViewerTitle.textContent = "LocalStorage";
  localStorageViewerTitle.style.fontSize = "15px";
  const localStorageViewerClose = document.createElement("button");
  localStorageViewerClose.type = "button";
  localStorageViewerClose.textContent = "Fermer";
  Object.assign(localStorageViewerClose.style, {
    padding: "5px 10px",
    border: "1px solid #8a9bb0",
    borderRadius: "4px",
    background: "#26384d",
    color: "#fff",
    font: "bold 11px Arial, sans-serif",
    cursor: "pointer"
  });
  localStorageViewerHeader.append(localStorageViewerTitle, localStorageViewerClose);

  const localStorageViewerSummary = document.createElement("div");
  Object.assign(localStorageViewerSummary.style, {
    marginBottom: "8px",
    color: "#d9e4f7",
    font: "13px Arial, sans-serif",
    lineHeight: "1.5",
    overflowWrap: "anywhere"
  });

  const localStorageTableContainer = document.createElement("div");
  Object.assign(localStorageTableContainer.style, {
    minHeight: "0",
    overflow: "auto",
    border: "1px solid rgba(154,180,225,.4)",
    borderRadius: "4px"
  });
  const localStorageTable = document.createElement("table");
  Object.assign(localStorageTable.style, {
    width: "100%",
    borderCollapse: "collapse",
    tableLayout: "fixed",
    color: "#fff",
    font: "13px Arial, sans-serif"
  });
  localStorageTableContainer.appendChild(localStorageTable);
  localStorageViewerPanel.append(
    localStorageViewerHeader,
    localStorageViewerSummary,
    localStorageTableContainer
  );
  localStorageViewer.appendChild(localStorageViewerPanel);

  const localStorageKeyDescriptions = {
    OGInfoCompteStorageData: "Stockage principal des paramètres et données d’InfoComptePlus.",
    OGInfoCompteMaxFleetSlot: "Ancienne clé séparée migrée vers DataSlots.MaxNbFleetSlot.",
    OGInfoCompteMaxExpeditions: "Ancienne clé séparée migrée vers DataSlots.MaxNbExpeditions.",
    OGInfoCompteSlotCapacities: "Ancienne clé regroupant les capacités de flotte et d’expédition.",
    cAdditionalDataF: "Ancienne clé des capacités de slots, conservée pour migration.",
    "OGInfoCompte.MonitorApi.Enabled": "État activé/désactivé du moniteur API.",
    "OGInfoCompte.MonitorApi.PanelVisible": "Visibilité du panneau InfoComptePlus.",
    "OGInfoCompte.MonitorApi.ActivityMinDelay": "Délai minimal entre les actions Activity."
  };

  function getLocalStorageKeyDescription(key) {
    if (localStorageKeyDescriptions[key]) return localStorageKeyDescriptions[key];
    if (key.startsWith("cAdditional")) {
      return "Ancienne clé InfoComptePlus conservée pour migration.";
    }
    return "Donnée enregistrée par le site ou une extension.";
  }

  function refreshLocalStorageViewer() {
    try {
      const entries = [];
      let totalBytes = 0;
      for (let index = 0; index < window.localStorage.length; index++) {
        const key = window.localStorage.key(index);
        if (key === null) continue;
        const value = window.localStorage.getItem(key) || "";
        const sizeBytes = (key.length + value.length) * 2;
        totalBytes += sizeBytes;
        entries.push({ key, value, sizeBytes });
      }
      entries.sort((left, right) => left.key.localeCompare(right.key));

      localStorageViewerSummary.textContent =
        `Origine : ${window.location.origin} · ${entries.length} clé(s) · `
        + `${(totalBytes / 1024).toFixed(2)} Ko utilisés (estimation UTF-16 ; quota maximal non exposé par le navigateur).`;

      localStorageTable.textContent = "";
      const headerRow = localStorageTable.createTHead().insertRow();
      ["Clé", "Valeur", "Description", "Taille (Ko)"].forEach(label => {
        const cell = document.createElement("th");
        cell.textContent = label;
        Object.assign(cell.style, {
          position: "sticky",
          top: "0",
          padding: "6px",
          borderBottom: "1px solid #718096",
          background: "#202d3d",
          textAlign: "left",
          verticalAlign: "top"
        });
        headerRow.appendChild(cell);
      });

      const body = localStorageTable.createTBody();
      if (entries.length === 0) {
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.textContent = "Aucune clé enregistrée.";
        cell.style.padding = "8px";
      }

      entries.forEach(({ key, value, sizeBytes }) => {
        const row = body.insertRow();
        [key, value, getLocalStorageKeyDescription(key), `${(sizeBytes / 1024).toFixed(2)} Ko`]
          .forEach((text, columnIndex) => {
            const cell = row.insertCell();
            Object.assign(cell.style, {
              padding: "6px",
              borderBottom: "1px solid rgba(154,180,225,.25)",
              verticalAlign: "top",
              overflowWrap: "anywhere",
              fontFamily: columnIndex < 2 ? "monospace" : "Arial, sans-serif",
              fontSize: "12px"
            });
            if (columnIndex === 1) {
              const valueContent = document.createElement("pre");
              valueContent.textContent = value;
              Object.assign(valueContent.style, {
                maxHeight: "120px",
                margin: "0",
                overflow: "auto",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                font: "inherit"
              });
              cell.appendChild(valueContent);
            } else {
              cell.textContent = text;
            }
          });
      });
      return true;
    } catch (error) {
      console.error("Impossible de lire le contenu du LocalStorage.", error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      showNotification(
        `Impossible de lire le LocalStorage : ${errorMessage}`,
        "error",
        "LocalStorage"
      );
      return false;
    }
  }

  function closeLocalStorageViewer() {
    localStorageViewer.style.display = "none";
    localStorageToggle.checked = false;
    localStorageSwitch.sync();
  }

  localStorageToggle.addEventListener("change", () => {
    if (!localStorageToggle.checked) {
      localStorageViewer.style.display = "none";
      return;
    }
    if (!refreshLocalStorageViewer()) {
      closeLocalStorageViewer();
      return;
    }
    localStorageViewer.style.display = "flex";
  });
  localStorageViewerClose.addEventListener("click", closeLocalStorageViewer);

  const activityResourceSummaryElement = document.createElement("table");
  Object.assign(activityResourceSummaryElement.style, {
    width: "100%",
    marginBottom: "2px",
    borderCollapse: "collapse",
    tableLayout: "auto",
    color: "#fff",
    font: "10px Arial, sans-serif"
  });
  const activityResourceValues = {};
  ["M", "C", "D"].forEach((label, index) => {
    const resource = ["metal", "crystal", "deuterium"][index];
    const row = activityResourceSummaryElement.insertRow();
    const labelCell = row.insertCell();
    labelCell.textContent = `${label} :`;
    labelCell.style.width = "25px";
    const valueCell = row.insertCell();
    Object.assign(valueCell.style, {
      textAlign: "right",
      whiteSpace: "nowrap",
      font: "9px monospace",
      fontVariantNumeric: "tabular-nums"
    });
    activityResourceValues[resource] = valueCell;
  });

  const activityResourceTimestampElement = document.createElement("div");
  Object.assign(activityResourceTimestampElement.style, {
    marginBottom: "6px",
    color: "#aaa",
    font: "9px Arial, sans-serif"
  });

  const activityCompletionSummaryElement = document.createElement("div");
  Object.assign(activityCompletionSummaryElement.style, {
    display: "none",
    marginBottom: "6px",
    color: "#d9e4f7",
    font: "9px Arial, sans-serif",
    lineHeight: "1.4"
  });

  const slotsSummaryElement = document.createElement("table");
  Object.assign(slotsSummaryElement.style, {
    width: "100%",
    marginBottom: "6px",
    borderCollapse: "collapse",
    tableLayout: "fixed",
    color: "#fff",
    font: "10px Arial, sans-serif"
  });
  const slotsDisplayValues = {};
  [["Flottes", "fleet"], ["Expéditions", "expedition"]].forEach(([label, key]) => {
    const row = slotsSummaryElement.insertRow();
    row.insertCell().textContent = `${label} :`;
    const valueCell = row.insertCell();
    valueCell.textContent = "-- / --";
    Object.assign(valueCell.style, {
      textAlign: "right",
      whiteSpace: "nowrap",
      fontVariantNumeric: "tabular-nums"
    });
    slotsDisplayValues[key] = valueCell;
  });
  slotsUiReady = true;

  const dataRow = document.createElement("div");
  Object.assign(dataRow.style, {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    marginBottom: "2px",
    color: "#fff"
  });
  const dataSwitch = createOnOffSwitch("Activer DATA");
  dataSwitch.label.append(document.createTextNode("DATA"));
  dataRow.appendChild(dataSwitch.label);

  const dataControlsRow = document.createElement("div");
  Object.assign(dataControlsRow.style, {
    display: "grid",
    gridTemplateColumns: "48px minmax(0, 1fr) 32px minmax(0, 1fr)",
    alignItems: "center",
    gap: "3px",
    marginBottom: "2px"
  });

  const dataScanCounter = document.createElement("span");
  const dataScanCallCount = document.createElement("span");
  const dataTargetCount = document.createElement("span");
  dataScanCallCount.textContent = "0";
  dataTargetCount.textContent = "0";
  dataScanCounter.title = "Appels DATA (targets collectés)";
  dataScanCounter.append(
    dataScanCallCount,
    document.createTextNode(" ("),
    dataTargetCount,
    document.createTextNode(")")
  );
  Object.assign(dataScanCounter.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    width: "48px",
    height: "20px",
    color: "#ff0",
    font: "bold 10px monospace",
    textAlign: "center",
    fontVariantNumeric: "tabular-nums",
    fontSize: "12px",
    border: "1px solid #75879a",
    borderRadius: "3px",
    background: "#202a36"
  });
  dataTargetCount.style.color = "#39ff14";
  dataTargetCount.style.fontWeight = "bold";
  dataTargetCount.style.textShadow = "0 0 4px #39ff14";

  const dataTimeRefreshInput = document.createElement("input");
  dataTimeRefreshInput.type = "text";
  dataTimeRefreshInput.inputMode = "numeric";
  dataTimeRefreshInput.pattern = "[0-9]*";
  dataTimeRefreshInput.name = "DataTimeRefresh";
  dataTimeRefreshInput.value = String(DEFAULT_DATA_REFRESH);
  dataTimeRefreshInput.setAttribute("aria-label", "DataTimeRefresh en millisecondes");
  dataTimeRefreshInput.title = "DataTimeRefresh (ms)";
  Object.assign(dataTimeRefreshInput.style, {
    width: "44px",
    boxSizing: "border-box",
    padding: "1px 2px",
    font: "9px Arial, sans-serif"
  });

  const dataGalaxySelect = document.createElement("select");
  dataGalaxySelect.name = "OGNumGalaxy";
  dataGalaxySelect.setAttribute("aria-label", "Galaxie G");
  dataGalaxySelect.title = "Galaxie G";
  Object.assign(dataGalaxySelect.style, {
    width: "30px",
    boxSizing: "border-box",
    padding: "1px",
    font: "9px Arial, sans-serif"
  });
  for (let galaxy = 1; galaxy <= 9; galaxy++) {
    const option = document.createElement("option");
    option.value = String(galaxy);
    option.textContent = String(galaxy);
    dataGalaxySelect.appendChild(option);
  }
  dataGalaxySelect.value = "1";

  const dataSystemInput = document.createElement("input");
  dataSystemInput.type = "text";
  dataSystemInput.inputMode = "numeric";
  dataSystemInput.pattern = "[0-9]*";
  dataSystemInput.name = "OGNumSystem";
  dataSystemInput.value = "1";
  dataSystemInput.setAttribute("aria-label", "Système S");
  dataSystemInput.title = "Système S";
  Object.assign(dataSystemInput.style, {
    width: "44px",
    boxSizing: "border-box",
    padding: "1px 2px",
    font: "9px Arial, sans-serif"
  });

  [dataTimeRefreshInput, dataGalaxySelect, dataSystemInput].forEach(input => {
    Object.assign(input.style, {
      boxSizing: "border-box",
      width: "100%",
      minWidth: "0",
      height: "20px",
      padding: "0",
      border: "1px solid #75879a",
      borderRadius: "3px",
      background: "#202a36",
      color: "#fff",
      font: "8px monospace",
      textAlign: "center"
    });
  });
  Object.assign(dataGalaxySelect.style, {
    padding: "0 1px",
    fontSize: "12px",
    textAlign: "left"
  });

  dataTimeRefreshInput.style.fontSize = "12px";
  dataSystemInput.style.fontSize = "12px";

  try {
    const savedGalaxy = Number(window.OGInfoCompteStorage.get(DATA_SCAN_GALAXY_STORAGE_PATH));
    const savedSystem = Number(window.OGInfoCompteStorage.get(DATA_SCAN_SYSTEM_STORAGE_PATH));
    if (Number.isInteger(savedGalaxy) && savedGalaxy >= 1 && savedGalaxy <= 9) {
      dataGalaxySelect.value = String(savedGalaxy);
    }
    if (Number.isInteger(savedSystem) && savedSystem >= 1 && savedSystem <= 499) {
      dataSystemInput.value = String(savedSystem);
    }
  } catch (error) {
    console.error("Impossible de restaurer les coordonnées DATA mémorisées.", error);
    showNotification("Impossible de restaurer les coordonnées DATA mémorisées.", "error", "DATA");
  }

  dataControlsRow.append(
    dataScanCounter,
    dataTimeRefreshInput,
    dataGalaxySelect,
    dataSystemInput
  );
  refreshDataTargetCount();

  const dataElapsedLabel = document.createElement("div");
  const dataElapsedTimeValue = document.createElement("span");
  dataElapsedTimeValue.textContent = "00:00:00.000";
  const dataElapsedWaitValue = document.createElement("span");
  dataElapsedWaitValue.textContent = "0 ms";
  dataElapsedWaitValue.style.color = "#ff0";
  dataElapsedLabel.append(
    dataElapsedTimeValue,
    document.createTextNode(" ("),
    dataElapsedWaitValue,
    document.createTextNode(")")
  );
  Object.assign(dataElapsedLabel.style, {
    marginBottom: "2px",
    color: "#d9e4f7",
    font: "11px monospace",
    fontVariantNumeric: "tabular-nums"
  });

  function normalizeDataScanSettings(galaxy, system, refresh) {
    const parsedGalaxy = Number(galaxy);
    const parsedSystem = Number(system);
    const parsedRefresh = Number(refresh);
    return {
      galaxy: Number.isInteger(parsedGalaxy) && parsedGalaxy >= 1 && parsedGalaxy <= 9
        ? parsedGalaxy
        : 1,
      system: Number.isInteger(parsedSystem) && parsedSystem >= 1 && parsedSystem <= 499
        ? parsedSystem
        : 1,
      refresh: Number.isSafeInteger(parsedRefresh)
        && parsedRefresh >= 0
        && parsedRefresh <= MAX_DATA_REFRESH
        ? parsedRefresh
        : DEFAULT_DATA_REFRESH
    };
  }

  function getDataScanSettings() {
    return normalizeDataScanSettings(
      dataGalaxySelect.value,
      dataSystemInput.value,
      dataTimeRefreshInput.value
    );
  }

  function saveDataScanCoordinates(settings) {
    try {
      window.OGInfoCompteStorage.set(DATA_SCAN_GALAXY_STORAGE_PATH, settings.galaxy);
      window.OGInfoCompteStorage.set(DATA_SCAN_SYSTEM_STORAGE_PATH, settings.system);
      return true;
    } catch (error) {
      console.error("Impossible de mémoriser les coordonnées DATA.", error);
      showNotification("Impossible de mémoriser les coordonnées DATA.", "error", "DATA");
      return false;
    }
  }

  function getStoredDataTargets() {
    try {
      const targets = window.OGInfoCompteStorage.get(DATA_TARGETS_STORAGE_PATH);
      if (targets === null) {
        window.OGInfoCompteStorage.set(DATA_TARGETS_STORAGE_PATH, []);
        return [];
      }
      if (!Array.isArray(targets)
          || targets.some(target => !target
            || typeof target !== "object"
            || typeof target.coords !== "string"
            || target.coords.trim() === "")) {
        throw new Error("Le format de OGInfoCompte.Targets est invalide.");
      }
      return targets;
    } catch (error) {
      console.error("Impossible de lire les targets DATA mémorisés.", error);
      showNotification("Impossible de lire les targets DATA mémorisés.", "error", "DATA");
      return null;
    }
  }

  function updateDataTargetCount(count) {
    dataTargetCount.textContent = String(count);
  }

  function refreshDataTargetCount() {
    const targets = getStoredDataTargets();
    if (targets === null) return false;
    updateDataTargetCount(targets.length);
    return true;
  }

  function mergeDataTargets(targets) {
    const storedTargets = getStoredDataTargets();
    if (storedTargets === null) return false;

    const targetsByCoords = new Map(
      storedTargets.map(target => [target.coords, target])
    );
    targets.forEach(target => {
      if (!target || typeof target !== "object"
          || typeof target.coords !== "string"
          || target.coords.trim() === "") {
        console.error("Target DATA invalide :", target);
        showNotification("Une target DATA est invalide et n'a pas été mémorisée.", "error", "DATA");
        return;
      }
      targetsByCoords.set(target.coords, target);
    });

    const mergedTargets = Array.from(targetsByCoords.values());
    try {
      window.OGInfoCompteStorage.set(DATA_TARGETS_STORAGE_PATH, mergedTargets);
      updateDataTargetCount(mergedTargets.length);
      return true;
    } catch (error) {
      console.error("Impossible de mémoriser les targets DATA.", error);
      showNotification("Impossible de mémoriser les targets DATA.", "error", "DATA");
      return false;
    }
  }

  function updateDataScanCounter(count) {
    dataScanCallCount.textContent = String(count);
  }

  function formatDataScanElapsed(elapsedMs) {
    const totalMilliseconds = Math.max(0, elapsedMs);
    const hours = Math.floor(totalMilliseconds / 3600000);
    const minutes = Math.floor((totalMilliseconds % 3600000) / 60000);
    const seconds = Math.floor((totalMilliseconds % 60000) / 1000);
    const milliseconds = totalMilliseconds % 1000;
    return [hours, minutes, seconds]
      .map(value => String(value).padStart(2, "0"))
      .join(":") + `.${String(milliseconds).padStart(3, "0")}`;
  }

  function updateDataScanElapsed() {
    if (dataScanStartedAt === null) return;
    dataElapsedTimeValue.textContent =
      formatDataScanElapsed(Date.now() - dataScanStartedAt);
    dataElapsedWaitValue.textContent = `${dataScanWaitMs} ms`;
  }

  function startDataScanElapsed(startedAt) {
    dataScanStartedAt = startedAt;
    dataScanWaitMs = 0;
    updateDataScanElapsed();
    if (dataScanElapsedInterval !== null) {
      clearInterval(dataScanElapsedInterval);
    }
    dataScanElapsedInterval = setInterval(updateDataScanElapsed, 100);
  }

  function stopDataScanElapsed() {
    updateDataScanElapsed();
    if (dataScanElapsedInterval !== null) {
      clearInterval(dataScanElapsedInterval);
      dataScanElapsedInterval = null;
    }
  }

  function readDataScanState() {
    let serializedState;
    try {
      serializedState = sessionStorage.getItem(DATA_SCAN_STORAGE_KEY);
    } catch (error) {
      console.error("Impossible de lire l'état du scanner DATA.", error);
      showNotification("Impossible de lire l'état du scanner DATA.", "error", "DATA");
      return null;
    }
    if (!serializedState) return null;

    try {
      const state = JSON.parse(serializedState);
      if (state && typeof state.initialPending !== "boolean") {
        state.initialPending = false;
      }
      if (!state
          || typeof state.active !== "boolean"
          || typeof state.initialPending !== "boolean"
          || !Number.isSafeInteger(state.count)
          || state.count < 0
          || !Number.isInteger(state.galaxy)
          || state.galaxy < 1
          || state.galaxy > 9
          || !Number.isInteger(state.system)
          || state.system < 1
          || state.system > 499
          || !Number.isSafeInteger(state.refresh)
          || state.refresh < 0
          || state.refresh > MAX_DATA_REFRESH
          || !Number.isInteger(state.initialSystem)
          || state.initialSystem < 1
          || state.initialSystem > 499
          || !Number.isSafeInteger(state.startedAt)
          || state.startedAt < 0) {
        throw new Error("État du scanner DATA invalide.");
      }
      return state;
    } catch (error) {
      console.error("Impossible de lire l'état du scanner DATA.", error);
      showNotification("L'état du scanner DATA est invalide et a été réinitialisé.", "error", "DATA");
      try {
        sessionStorage.removeItem(DATA_SCAN_STORAGE_KEY);
      } catch (storageError) {
        console.error("Impossible de supprimer l'état invalide du scanner DATA.", storageError);
      }
      return null;
    }
  }

  function saveDataScanState(count, settings, options = {}) {
    try {
      sessionStorage.setItem(DATA_SCAN_STORAGE_KEY, JSON.stringify({
        active: options.active !== false,
        count,
        galaxy: settings.galaxy,
        system: settings.system,
        refresh: settings.refresh,
        initialSystem: options.initialSystem ?? settings.system,
        startedAt: options.startedAt ?? Date.now(),
        initialPending: options.initialPending === true
      }));
      return true;
    } catch (error) {
      console.error("Impossible d'enregistrer l'état du scanner DATA.", error);
      showNotification("Impossible d'enregistrer l'état du scanner DATA.", "error", "DATA");
      return false;
    }
  }

  function stopDataScan(persist = true) {
    dataScanRunId++;
    if (dataScanTimer !== null) {
      clearTimeout(dataScanTimer);
      dataScanTimer = null;
      if (dataScanTimerResolve) {
        dataScanTimerResolve();
        dataScanTimerResolve = null;
      }
    }
    if (persist) {
      try {
        sessionStorage.removeItem(DATA_SCAN_STORAGE_KEY);
      } catch (error) {
        console.error("Impossible de supprimer l'état du scanner DATA.", error);
        showNotification("Impossible de supprimer l'état du scanner DATA.", "error", "DATA");
      }
    }
    stopDataScanElapsed();
  }

  function ScanDataAndImport(G = 1, S = 1) {
    const settings = normalizeDataScanSettings(
      G,
      S,
      dataTimeRefreshInput.value
    );
    const state = readDataScanState();
    const count = (state ? state.count : 0) + 1;
    updateDataScanCounter(count);

    const activeState = state || {
      initialSystem: settings.system,
      startedAt: Date.now(),
      initialPending: true
    };
    const galaxyInput = document.getElementById("galaxy_input");
    const systemInput = document.getElementById("system_input");
    if (!galaxyInput || !systemInput) {
      console.error("Contrôles galaxie/système introuvables.");
      showNotification("Impossible de lancer DATA : page Galaxie introuvable.", "error", "DATA");
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      stopDataScan();
      return;
    }

    if (activeState.initialPending) {
      const initialSettings = getDataScanSettings();
      systemInput.focus();
      galaxyInput.value = String(initialSettings.galaxy);
      systemInput.value = String(initialSettings.system);
      window.galaxy = initialSettings.galaxy;
      window.system = initialSettings.system;
      if (!saveDataScanState(count, initialSettings, {
        initialSystem: initialSettings.system,
        startedAt: activeState.startedAt,
        initialPending: false
      })) {
        dataSwitch.input.checked = false;
        dataSwitch.sync();
        stopDataScan(false);
        return;
      }
      systemInput.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        bubbles: true
      }));
      systemInput.dispatchEvent(new KeyboardEvent("keypress", {
        key: "Enter",
        code: "Enter",
        bubbles: true
      }));
      systemInput.dispatchEvent(new KeyboardEvent("keyup", {
        key: "Enter",
        code: "Enter",
        bubbles: true
      }));
      return;
    }

    const nextSystem = settings.system >= 499 ? 1 : settings.system + 1;
    if (nextSystem === activeState.initialSystem) {
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      const completedStateSaved = saveDataScanState(count, {
        ...settings,
        system: nextSystem
      }, {
        active: false,
        initialSystem: activeState.initialSystem,
        startedAt: activeState.startedAt,
        initialPending: false
      });
      stopDataScan(!completedStateSaved);
      return;
    }

    const nextSystemLink = document.querySelector(".galaxy_icons.next.ipiHintable");
    if (!nextSystemLink) {
      console.error("Lien du système suivant introuvable.");
      showNotification("Impossible de continuer DATA : lien du système suivant introuvable.", "error", "DATA");
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      stopDataScan();
      return;
    }

    dataSystemInput.value = String(nextSystem);
    if (!saveDataScanState(count, {
      ...settings,
      system: nextSystem
    }, {
      initialSystem: activeState.initialSystem,
      startedAt: activeState.startedAt,
      initialPending: false
    })) {
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      stopDataScan(false);
      return;
    }
    nextSystemLink.click();
  }
  window.ScanDataAndImport = ScanDataAndImport;

  async function waitForDataPageLoaded(runId) {
    let idleSince = null;
    while (runId === dataScanRunId && dataSwitch.input.checked) {
      if (document.readyState === "complete" && pageRequestsPending === 0) {
        if (idleSince === null) idleSince = Date.now();
        if (Date.now() - idleSince >= 500) return true;
      } else {
        idleSince = null;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return false;
  }

  async function runDataScanStep() {
    if (dataScanRunner || !dataSwitch.input.checked) return;

    const runId = dataScanRunId;
    dataScanRunner = true;
    try {
      while (runId === dataScanRunId && dataSwitch.input.checked) {
        if (!(await waitForDataPageLoaded(runId)) || runId !== dataScanRunId) return;

        const state = readDataScanState();
        if (!state || !state.active) return;
        if (!state.initialPending) {
          const scanResult = window.ScanForIna(state.galaxy, state.system);
          if (!mergeDataTargets(scanResult.Targets)) {
            dataSwitch.input.checked = false;
            dataSwitch.sync();
            stopDataScan();
            return;
          }
          const delay = state.refresh + Math.floor(Math.random() * 501);
          dataScanWaitMs = delay;
          updateDataScanElapsed();
          await new Promise(resolve => {
            dataScanTimerResolve = resolve;
            dataScanTimer = setTimeout(() => {
              dataScanTimer = null;
              dataScanTimerResolve = null;
              resolve();
            }, delay);
          });
          if (runId !== dataScanRunId || !dataSwitch.input.checked) return;
        }

        ScanDataAndImport(state.galaxy, state.system);
        const nextState = readDataScanState();
        if (!nextState || !nextState.active) return;
      }
    } finally {
      dataScanRunner = false;
    }
  }

  function startDataScan() {
    const settings = getDataScanSettings();
    if (!saveDataScanCoordinates(settings)) {
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      return;
    }
    const state = readDataScanState();
    const count = state ? state.count : 0;
    const startedAt = Date.now();
    updateDataScanCounter(count);
    if (!saveDataScanState(count, settings, {
      initialSystem: settings.system,
      startedAt,
      initialPending: true
    })) {
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      return;
    }

    startDataScanElapsed(startedAt);
    const galaxyLink = Array.from(document.querySelectorAll(
      '#menuTable a.menubutton[href*="component=galaxy"]'
    ))[0];
    if (!galaxyLink) {
      console.error("Lien Galaxie introuvable ; DATA n'a pas démarré.");
      showNotification("Impossible de démarrer DATA : lien Galaxie introuvable.", "error", "DATA");
      dataSwitch.input.checked = false;
      dataSwitch.sync();
      stopDataScan();
      return;
    }
    galaxyLink.click();
  }

  function saveDataScanSettings() {
    const settings = getDataScanSettings();
    dataGalaxySelect.value = String(settings.galaxy);
    dataSystemInput.value = String(settings.system);
    dataTimeRefreshInput.value = String(settings.refresh);
    saveDataScanCoordinates(settings);
    if (dataSwitch.input.checked) {
      const state = readDataScanState();
      saveDataScanState(state ? state.count : 0, settings, {
        initialSystem: state ? state.initialSystem : settings.system,
        startedAt: state ? state.startedAt : Date.now(),
        initialPending: state ? state.initialPending : false
      });
    }
  }

  dataTimeRefreshInput.addEventListener("change", saveDataScanSettings);
  dataGalaxySelect.addEventListener("change", saveDataScanSettings);
  dataSystemInput.addEventListener("change", saveDataScanSettings);
  dataSwitch.input.addEventListener("change", () => {
    if (dataSwitch.input.checked) {
      startDataScan();
    } else {
      stopDataScan();
    }
  });

  function createPanelSeparator() {
    const separator = document.createElement("div");
    Object.assign(separator.style, {
      borderTop: "1px solid rgba(154,180,225,.55)",
      margin: "4px 0"
    });
    return separator;
  }

  const activitySeparator = createPanelSeparator();
  const slotsSeparator = createPanelSeparator();
  const localStorageSeparator = createPanelSeparator();
  const dataSeparator = createPanelSeparator();
  const htmlSeparator = createPanelSeparator();
  const fleetSeparator = createPanelSeparator();
  const pageSourceLink = document.createElement("a");
  pageSourceLink.href = "#";
  pageSourceLink.textContent = "HTML";
  Object.assign(pageSourceLink.style, {
    display: "block",
    marginBottom: "6px",
    color: "#8cf",
    cursor: "pointer"
  });
  pageSourceLink.addEventListener("click", async event => {
    event.preventDefault();

    if (pageSourceLink.dataset.generating === "true") return;
    pageSourceLink.dataset.generating = "true";
    pageSourceLink.textContent = "Attente des chargements...";

    try {
      while (true) {
        if (pageRequestsPending > 0) {
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        }

        await new Promise(resolve => setTimeout(resolve, IDLE_DELAY));
        if (pageRequestsPending === 0) break;
      }

      const pageParameters = new URLSearchParams(window.location.search);
      const pageName = pageParameters.get("component") || pageParameters.get("page") || "unknown";
      const safePageName = pageName.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");
      const doctype = document.doctype
        ? new XMLSerializer().serializeToString(document.doctype) + "\n"
        : "";
      const pageSource = doctype + document.documentElement.outerHTML;
      const fileUrl = URL.createObjectURL(
        new Blob([pageSource], { type: "text/html;charset=utf-8" })
      );
      const downloadLink = document.createElement("a");

      downloadLink.href = fileUrl;
      downloadLink.download = `OGInfoCompte_${safePageName}.html`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (error) {
      console.error("Impossible de générer le fichier HTML de la page.", error);
      window.alert("Impossible de générer le fichier HTML de la page.");
    } finally {
      delete pageSourceLink.dataset.generating;
      pageSourceLink.textContent = "HTML";
    }
  });

  const mainSwitch = createOnOffSwitch("Activer InfoComptePlus");
  const toggle = mainSwitch.input;
  toggle.checked = enabled;
  mainSwitch.sync();

  const status = document.createElement("span");

  Object.assign(status.style, {
    fontWeight: "bold"
  });

  header.append(mainSwitch.label, status);

  // Ligne des flottes
  const fleetButton = document.createElement("div");

  Object.assign(fleetButton.style, {
    display: "none",
    marginTop: "6px",
    color: "#00ff00",
    fontWeight: "bold",
    cursor: "pointer",
    font: "bold 12px Arial, sans-serif"
  });

  // Détails des missions
  const fleetDetails = document.createElement("div");

  Object.assign(fleetDetails.style, {
    display: "none",
    marginTop: "8px",
    paddingTop: "6px",
    borderTop: "1px solid #666",
    lineHeight: "1.6"
  });

  panel.append(
    versionLabel,
    activitySeparator,
    activityRow,
    activityResourceSummaryElement,
    activityResourceTimestampElement,
    activityCompletionSummaryElement,
    activityStatus,
    slotsSeparator,
    slotsRow,
    slotsSummaryElement,
    localStorageSeparator,
    localStorageRow,
    dataSeparator,
    dataRow,
    dataControlsRow,
    dataElapsedLabel,
    htmlSeparator,
    pageSourceLink,
    fleetSeparator,
    header,
    fleetButton,
    fleetDetails
  );
  document.body.appendChild(panel);
  document.body.appendChild(localStorageViewer);

  window.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key.toLowerCase() !== "o") return;

    const target = event.target;
    if (target instanceof Element
        && (target.matches("input, textarea, select") || target.isContentEditable)) return;

    panelVisible = !panelVisible;
    panel.style.display = panelVisible ? "block" : "none";
    window.OGInfoCompteStorage.set(PANEL_VISIBILITY_STORAGE_KEY, panelVisible);
  });

  // Vérifie si le compte à rebours est terminé
  function isFleetDone(fleet) {
    const countDown = fleet.querySelector("td.countDown");

    if (!countDown) return false;

    return /^(done|terminé)$/i.test(countDown.textContent.trim());
  }

  // Comptage des flottes par ID
  // L'ID du retour = ID de l'envoi + 1
  function getFleetStats() {
    const table = document.querySelector("#eventContent");

    const stats = {
      active: 0,
      returning: 0,
      total: 0,
      missions: {}
    };

    if (!table) return stats;

    const fleetsById = new Map();

    const fleets = table.querySelectorAll("tr.eventFleet");

    fleets.forEach(fleet => {
      const fleetId = fleet.id;
      const match = fleetId && fleetId.match(/^eventRow-(\d+)$/);

      if (!match) return;

      // Ignore les flottes terminées
      if (isFleetDone(fleet)) return;

      const id = Number(match[1]);
      const missionId = fleet.getAttribute("data-mission-type");
      const returnFlight = fleet.getAttribute("data-return-flight");

      if (missionId === null) return;

      if (returnFlight !== "true" && returnFlight !== "false") {
        return;
      }

      fleetsById.set(id, {
        id,
        missionId,
        returnFlight
      });
    });

    const countedFleetIds = new Set();

    fleetsById.forEach((fleet, id) => {
      if (countedFleetIds.has(id)) return;

      let missionId;
      let isReturning;

      if (fleet.returnFlight === "false") {
        // Envoi : priorité à la ligne d'envoi
        missionId = fleet.missionId;
        isReturning = false;

        // Le retour associé possède l'ID + 1
        countedFleetIds.add(id + 1);

      } else {
        // Retour : recherche de l'envoi correspondant (ID - 1)
        const sendingFleet = fleetsById.get(id - 1);

        if (sendingFleet && sendingFleet.returnFlight === "false") {
          // L'envoi existe encore : ne pas compter le retour
          countedFleetIds.add(id);
          return;
        }

        // L'envoi a disparu : on compte le retour
        missionId = fleet.missionId;
        isReturning = true;
      }

      countedFleetIds.add(id);
      stats.total++;

      const missionName =
        missionTypes[missionId] || `Mission ${missionId}`;

      if (!stats.missions[missionName]) {
        stats.missions[missionName] = {
          active: 0,
          returning: 0
        };
      }

      if (isReturning) {
        stats.returning++;
        stats.missions[missionName].returning++;
      } else {
        stats.active++;
        stats.missions[missionName].active++;
      }
    });

    return stats;
  }

  function parseSlotCounter(element) {
    if (!element) return null;
    const match = element.textContent.match(/(\d+)\s*\/\s*(\d+)/);
    if (!match) return null;
    const used = Number(match[1]);
    const total = Number(match[2]);
    return Number.isSafeInteger(used) && Number.isSafeInteger(total)
      ? { used, total }
      : null;
  }

  function getLiveSlotCapacities() {
    const counters = Array.from(document.querySelectorAll("#slots span.tooltip.advice"));
    if (counters.length < 2) return null;
    const getCounterLabels = counter =>
      `${counter.getAttribute("data-tooltip-title") || ""} ${counter.textContent}`.toLowerCase();
    const fleetCounter = counters.find(counter =>
      /fleet slots|slot.{0,15}flotte/i.test(getCounterLabels(counter))
        || /\b(?:fleets|flottes)\s*:/i.test(counter.textContent)
    ) || counters[0];
    const expeditionCounter = counters.find(counter =>
      /expedition slots|slot.{0,20}exp[eé]dition/i.test(getCounterLabels(counter))
        || /\bexp[eé]ditions?\s*:/i.test(counter.textContent)
    ) || counters.find(counter => counter !== fleetCounter) || counters[1];
    const fleet = parseSlotCounter(fleetCounter);
    const expedition = parseSlotCounter(expeditionCounter);
    return fleet && expedition
      ? { fleet: fleet.total, expedition: expedition.total }
      : null;
  }

  function loadSavedSlotCapacities() {
    let saved;
    try {
      saved = window.OGInfoCompteStorage.getFleetSlotCapacities();
    } catch (error) {
      console.error("Impossible de lire les capacités de slots mémorisées.", error);
      showNotification("Impossible de lire les capacités de slots mémorisées.", "error", "Slots");
      return;
    }
    if (!saved || typeof saved !== "object") return;
    const fleet = Number(saved.fleet);
    const expedition = Number(saved.expedition);
    if (Number.isSafeInteger(fleet) && fleet > 0) slotCapacities.fleet = fleet;
    if (Number.isSafeInteger(expedition) && expedition > 0) slotCapacities.expedition = expedition;
  }

  function persistSlotCapacities(capacities) {
    try {
      window.OGInfoCompteStorage.setFleetSlotCapacities({
        fleet: capacities.fleet,
        expedition: capacities.expedition
      });
      return true;
    } catch (error) {
      console.error("Impossible de mémoriser les capacités de slots.", error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      showNotification(
        `Impossible de mémoriser les capacités de slots : ${errorMessage}`,
        "error",
        "Slots"
      );
      return false;
    }
  }

  function updateSlotCapacitiesFromPage() {
    const liveCapacities = getLiveSlotCapacities();
    if (liveCapacities
        && (liveCapacities.fleet !== slotCapacities.fleet
          || liveCapacities.expedition !== slotCapacities.expedition)) {
      if (persistSlotCapacities(liveCapacities)) {
        slotCapacities = liveCapacities;
      }
    }
  }

  function updateSlotAvailabilityIndicator(indicator, label, used, total) {
    let color = "#596170";
    let status = "données indisponibles";
    if (Number.isSafeInteger(used) && Number.isSafeInteger(total) && total > 0) {
      const available = Math.max(total - used, 0);
      if (available === 0) {
        color = "#b71c1c";
        status = "aucun slot disponible";
      } else if (used > total / 2) {
        color = "#c77700";
        status = `${available} slot(s) disponible(s), plus de la moitié utilisée`;
      } else {
        color = "#238b45";
        status = `${available} slot(s) disponible(s)`;
      }
    }
    indicator.style.background = color;
    indicator.style.borderColor = color;
    indicator.title = `${label} : ${status}`;
    indicator.setAttribute("aria-label", indicator.title);
  }

  function refreshSlotsDisplay(showRefreshIndicator = false) {
    if (showRefreshIndicator) {
      slotsRefreshIndicator.textContent = "*";
      if (slotsRefreshIndicatorTimer !== null) {
        clearTimeout(slotsRefreshIndicatorTimer);
      }
      slotsRefreshIndicatorTimer = setTimeout(() => {
        slotsRefreshIndicator.textContent = "";
        slotsRefreshIndicatorTimer = null;
      }, 300);
    }

    updateSlotCapacitiesFromPage();

    if (!document.querySelector("#eventContent")) {
      slotsDisplayValues.fleet.textContent = `-- / ${slotCapacities.fleet ?? "--"}`;
      slotsDisplayValues.expedition.textContent = `-- / ${slotCapacities.expedition ?? "--"}`;
      updateSlotAvailabilityIndicator(
        fleetAvailabilityIndicator,
        "Flottes",
        null,
        slotCapacities.fleet
      );
      updateSlotAvailabilityIndicator(
        expeditionAvailabilityIndicator,
        "Expéditions",
        null,
        slotCapacities.expedition
      );
      return;
    }

    const stats = getFleetStats();
    const expeditionStats = stats.missions.Expedition || { active: 0, returning: 0 };
    const fleetUsed = stats.total;
    const expeditionUsed = expeditionStats.active + expeditionStats.returning;
    slotsDisplayValues.fleet.textContent = `${fleetUsed} / ${slotCapacities.fleet ?? "--"}`;
    slotsDisplayValues.expedition.textContent = `${expeditionUsed} / ${slotCapacities.expedition ?? "--"}`;
    updateSlotAvailabilityIndicator(
      fleetAvailabilityIndicator,
      "Flottes",
      fleetUsed,
      slotCapacities.fleet
    );
    updateSlotAvailabilityIndicator(
      expeditionAvailabilityIndicator,
      "Expéditions",
      expeditionUsed,
      slotCapacities.expedition
    );
  }

  function startSlotsMonitor(persist = true) {
    if (slotsRefreshInterval !== null) return;
    if (persist) {
      try {
        sessionStorage.setItem(SLOTS_MONITOR_STORAGE_KEY, "true");
      } catch (error) {
        slotsToggle.checked = false;
        console.error("Impossible d'enregistrer l'activation du compteur Slots.", error);
        showNotification("Impossible d'enregistrer l'activation du compteur Slots.", "error", "Slots");
        return;
      }
    }
    refreshSlotsDisplay(true);
    if ((slotCapacities.fleet === null || slotCapacities.expedition === null)
        && !slotCapacityWarningShown) {
      slotCapacityWarningShown = true;
      showNotification("Capacité inconnue : ouvrez Fleet une fois pour mémoriser le nombre total de slots.", "warning", "Slots");
    }
    slotsRefreshInterval = setInterval(() => refreshSlotsDisplay(true), 1200);
  }

  function stopSlotsMonitor(persist = true) {
    if (slotsRefreshInterval !== null) {
      clearInterval(slotsRefreshInterval);
      slotsRefreshInterval = null;
    }
    if (slotsRefreshIndicatorTimer !== null) {
      clearTimeout(slotsRefreshIndicatorTimer);
      slotsRefreshIndicatorTimer = null;
    }
    slotsRefreshIndicator.textContent = "";
    if (persist) {
      try {
        sessionStorage.setItem(SLOTS_MONITOR_STORAGE_KEY, "false");
      } catch (error) {
        console.error("Impossible d'enregistrer la désactivation du compteur Slots.", error);
        showNotification("Impossible d'enregistrer la désactivation du compteur Slots.", "error", "Slots");
      }
    }
  }

  loadSavedSlotCapacities();
  updateSlotCapacitiesFromPage();

  // Formate la date avec les millisecondes
  function formatTimestamp(date) {
    const pad = (value, size = 2) =>
      String(value).padStart(size, "0");

    return (
      `${pad(date.getDate())}/` +
      `${pad(date.getMonth() + 1)}/` +
      `${date.getFullYear()} ` +
      `${pad(date.getHours())}:` +
      `${pad(date.getMinutes())}:` +
      `${pad(date.getSeconds())}.` +
      `${pad(date.getMilliseconds(), 3)}`
    );
  }

  function getSpyReportNavigationUrl(report, component, missionId) {
    const coordinates = String(report.coordinates || "").match(/^(\d{1,2}):(\d{1,3}):(\d{1,2})$/);
    if (!coordinates) return "#";

    const url = new URL(window.location.href);
    url.searchParams.set("page", "ingame");
    url.searchParams.set("component", component);
    url.searchParams.set("galaxy", coordinates[1]);
    url.searchParams.set("system", coordinates[2]);
    url.searchParams.set("position", coordinates[3]);

    if (component === "fleetdispatch") {
      const selectedShips = window.getInfoComptePlusFleetSelection
        ? window.getInfoComptePlusFleetSelection(report)
        : (report.fleetToSend || {});
      url.searchParams.set("type", String(report.targetPlanetType || (report.locationType === "moon" ? 3 : 1)));
      url.searchParams.set("mission", String(missionId || 1));
      Object.entries(selectedShips).forEach(([shipId, count]) => {
        if (/^\d+$/.test(shipId) && Number.isSafeInteger(Number(count)) && Number(count) > 0) {
          url.searchParams.set(`am${shipId}`, String(count));
        }
      });
    }

    return url.toString();
  }

  const SPY_GALAXY_HIGHLIGHT_KEY = "cAdditionalSpyGalaxyHighlight";

  function normalizeSpyCoordinates(value) {
    const match = String(value || "").match(/(\d{1,2})\s*:\s*(\d{1,3})\s*:\s*(\d{1,2})/);
    return match ? `${match[1]}:${match[2]}:${match[3]}` : null;
  }

  function highlightPendingSpyPosition() {
    if (currentPage !== "galaxy") return;

    const pendingValue = sessionStorage.getItem(SPY_GALAXY_HIGHLIGHT_KEY);
    if (!pendingValue) return;

    let pending;
    try {
      pending = JSON.parse(pendingValue);
    } catch (error) {
      console.error("La position à surligner dans la galaxie est invalide.", error);
      sessionStorage.removeItem(SPY_GALAXY_HIGHLIGHT_KEY);
      return;
    }

    let attempts = 0;
    const findAndHighlight = () => {
      const rows = document.querySelectorAll(".galaxyTable .galaxyRow");
      const expectedPosition = String(pending.coordinates || "").split(":")[2];
      const targetRow = Array.from(rows).find(row => {
        const rowPosition = row.querySelector(".htmlTooltip h1 span")
          || row.querySelector(".cellPosition")
          || row.querySelector("[data-position]");
        if (!rowPosition) return false;
        const rowCoordinates = normalizeSpyCoordinates(rowPosition.textContent)
          || normalizeSpyCoordinates(rowPosition.getAttribute("data-position"));
        if (rowCoordinates) return rowCoordinates === pending.coordinates;

        const position = row.getAttribute("data-position") || rowPosition.textContent;
        return String(parseInt(position, 10)) === expectedPosition;
      });

      if (targetRow) {
        targetRow.classList.add("ogl-highlighted");
        targetRow.scrollIntoView({ behavior: "smooth", block: "center" });
        sessionStorage.removeItem(SPY_GALAXY_HIGHLIGHT_KEY);
        return;
      }

      attempts++;
      if (attempts < 30) {
        setTimeout(findAndHighlight, 150);
      } else {
        sessionStorage.removeItem(SPY_GALAXY_HIGHLIGHT_KEY);
        console.warn(`Position galaxie introuvable pour le surlignage : ${pending.coordinates}`);
      }
    };

    findAndHighlight();
  }

  highlightPendingSpyPosition();

  // Affichage du détail des missions
  function renderFleetDetails(stats) {
    fleetDetails.innerHTML = "";

    Object.entries(stats.missions)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([mission, counts]) => {
        const line = document.createElement("div");
        line.textContent = `${mission} (${counts.active}/${counts.returning})`;
        fleetDetails.appendChild(line);
      });

    const total = document.createElement("div");
    Object.assign(total.style, {
      fontWeight: "bold",
      marginTop: "5px",
      borderTop: "1px solid #666",
      paddingTop: "5px"
    });
    total.textContent = `TOTAL (${stats.active}/${stats.returning})`;
    fleetDetails.appendChild(total);

    const updateLine = document.createElement("div");
    Object.assign(updateLine.style, {
      marginTop: "3px",
      color: "#aaa",
      fontSize: "11px"
    });
    updateLine.textContent = `MAJ : ${lastFleetRefresh ? formatTimestamp(lastFleetRefresh) : "--"}`;
    fleetDetails.appendChild(updateLine);

  }

  function renderSpyReportList() {
    const spyReportState = window.getInfoComptePlusSpyReportState
      ? window.getInfoComptePlusSpyReportState()
      : null;
    if (!spyReportState || !spyReportState.visible) return;

    const reportSection = document.createElement("div");
    reportSection.style.cssText = "width:100%;box-sizing:border-box;padding:4px;color:#f2f2f2;font:12px Arial,sans-serif;";
    const title = document.createElement("div");
    title.textContent = `Rapports d'espionnage (${spyReportState.rows.length}) — T : messages`;
    title.style.cssText = "margin-bottom:4px;padding:4px;border-bottom:1px solid #52616f;font-weight:bold;";
    reportSection.appendChild(title);

    const categoryCounts = {};
    SPY_REPORT_TAB_CATEGORIES.forEach(category => {
      categoryCounts[category] = 0;
    });
    spyReportState.rows.forEach(({ report }) => {
      if (Object.prototype.hasOwnProperty.call(categoryCounts, report.category)) {
        categoryCounts[report.category]++;
      }
    });

    const tabs = document.createElement("div");
    tabs.style.cssText = "display:flex;gap:2px;margin-top:2px;width:100%;";
    SPY_REPORT_TAB_CATEGORIES.forEach(category => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.setAttribute("aria-pressed", String(selectedSpyReportCategory === category));
      tab.style.cssText = `position:relative;flex:1;min-width:0;padding:5px 1px 4px;border:${selectedSpyReportCategory === category ? "2px solid #8be9fd" : "1px solid #718096"};border-radius:4px;background:${selectedSpyReportCategory === category ? "#17445b" : "#202a36"};color:#fff;font:9px Arial,sans-serif;font-weight:${selectedSpyReportCategory === category ? "bold" : "normal"};white-space:nowrap;cursor:pointer;box-shadow:${selectedSpyReportCategory === category ? "0 0 0 1px #36bffa,inset 0 0 7px rgba(139,233,253,.3)" : "0 1px 2px rgba(0,0,0,.5)"};`;
      const label = document.createElement("span");
      label.textContent = category;
      const count = document.createElement("sup");
      count.textContent = String(categoryCounts[category]);
      count.style.cssText = "position:absolute;top:-5px;right:1px;display:inline-flex;min-width:12px;height:12px;box-sizing:border-box;align-items:center;justify-content:center;padding:0 2px;border:1px solid #fff;border-radius:2px;background:#ffd54f;color:#17212b;font: bold 8px Arial,sans-serif;box-shadow:0 1px 3px rgba(0,0,0,.7);";
      tab.append(label, count);
      tab.addEventListener("click", () => {
        selectedSpyReportCategory = category;
        try {
          window.OGInfoCompteStorage.set(SPY_REPORT_SELECTED_CATEGORY_KEY, category);
        } catch (error) {
          console.error("Impossible de mémoriser l'onglet de rapports sélectionné.", error);
          showNotification("Impossible de mémoriser l'onglet sélectionné.","error","Spy reports");
        }
        renderSpyReportList();
      });
      tabs.appendChild(tab);
    });
    reportSection.appendChild(tabs);

    const savedSort = spyReportState.sortByCategory[selectedSpyReportCategory] || {};
    const validSortFields = ["resourcesTotal", "metal", "crystal", "deuterium", "age"];
    const hasSavedSort = validSortFields.includes(savedSort.field);
    const sortField = hasSavedSort ? savedSort.field : "resourcesTotal";
    const sortDirection = savedSort.direction === "asc" ? "asc" : "desc";
    const visibleRows = spyReportState.rows
      .filter(({ report }) => report.category === selectedSpyReportCategory)
      .slice();
    const getSortValue = row => {
      if (sortField === "age") return row.ageMinutes;
      if (sortField === "resourcesTotal") return row.resourceTotal;
      return Number(row.resources[sortField]) || 0;
    };
    visibleRows.sort((a, b) => {
      const aValue = getSortValue(a);
      const bValue = getSortValue(b);
      if (aValue == null || bValue == null) {
        if (aValue == null && bValue != null) return 1;
        if (aValue != null && bValue == null) return -1;
      } else if (aValue !== bValue) {
        return (sortDirection === "desc" ? -1 : 1) * (aValue - bValue);
      }
      return String(a.report.coordinates || a.report.messageId)
        .localeCompare(String(b.report.coordinates || b.report.messageId));
    });

    const toolbar = document.createElement("div");
    toolbar.style.cssText = "display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:2px;margin:3px 0 4px;";
    const addToolbarButton = (label, buttonTitle, onClick, options = {}) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.title = buttonTitle;
      button.setAttribute("aria-label", buttonTitle);
      button.setAttribute("aria-pressed", String(Boolean(options.active)));
      button.disabled = Boolean(options.disabled);
      button.style.cssText = `display:inline-flex;min-width:25px;height:24px;box-sizing:border-box;align-items:center;justify-content:center;padding:0 4px;border:1px solid ${options.active ? "#70cfff" : "#75879a"};border-radius:4px;background:${options.active ? "#17445b" : options.danger ? "#482126" : "#202a36"};color:#fff;font:bold 11px Arial,sans-serif;cursor:${options.disabled ? "default" : "pointer"};opacity:${options.disabled ? ".45" : "1"};box-shadow:0 1px 2px rgba(0,0,0,.4);`;
      button.addEventListener("click", onClick);
      toolbar.appendChild(button);
      return button;
    };

    addToolbarButton(
      "🗑",
      `Supprimer tous les rapports sauvegardés de ${selectedSpyReportCategory}`,
      () => {
        const count = categoryCounts[selectedSpyReportCategory];
        if (!count || !window.confirm(`Supprimer les ${count} rapport(s) enregistrés dans ${selectedSpyReportCategory} ?`)) return;
        const removed = window.deleteInfoComptePlusSpyReportCategory(selectedSpyReportCategory, false);
        if (removed === null) return;
        showNotification(`${removed} rapport(s) supprimé(s) de ${selectedSpyReportCategory}.`,"success","Spy reports");
        renderSpyReportList();
      },
      { danger: true, disabled: categoryCounts[selectedSpyReportCategory] === 0 }
    );
    const expiredCount = spyReportState.expiredCounts[selectedSpyReportCategory] || 0;
    addToolbarButton(
      "⌛",
      `Supprimer les ${expiredCount} rapport(s) expirés depuis plus d'une heure de ${selectedSpyReportCategory}`,
      () => {
        if (!expiredCount || !window.confirm(`Supprimer les ${expiredCount} rapport(s) expirés de ${selectedSpyReportCategory} ?`)) return;
        const removed = window.deleteInfoComptePlusSpyReportCategory(selectedSpyReportCategory, true);
        if (removed === null) return;
        showNotification(`${removed} rapport(s) expiré(s) supprimé(s).`,"success","Spy reports");
        renderSpyReportList();
      },
      { danger: true, disabled: expiredCount === 0 }
    );

    const sortButtons = [
      ["resourcesTotal", "Σ", "somme des ressources"],
      ["metal", "M", "métal"],
      ["crystal", "C", "cristal"],
      ["deuterium", "D", "deutérium"],
      ["age", "◷", "âge"]
    ];
    sortButtons.forEach(([field, icon, label]) => {
      const active = sortField === field;
      const direction = active ? sortDirection : "desc";
      const directionIcon = direction === "desc" ? "↓" : "↑";
      addToolbarButton(
        `${icon}${active ? directionIcon : ""}`,
        `Trier par ${label} ${direction === "desc" ? "décroissant" : "croissant"}${active ? " (tri actif)" : ""}`,
        () => {
          const nextDirection = active && hasSavedSort && sortDirection === "desc" ? "asc" : "desc";
          if (window.setInfoComptePlusSpyReportSort(
            selectedSpyReportCategory,
            field,
            nextDirection
          )) {
            renderSpyReportList();
          }
        },
        { active }
      );
    });
    reportSection.appendChild(toolbar);

    const reportList = document.createElement("div");
    reportList.style.cssText = "width:100%;max-height:none;overflow:visible;margin-top:2px;";
    if (visibleRows.length === 0) {
      const empty = document.createElement("div");
      empty.textContent = `Aucun rapport dans ${selectedSpyReportCategory}. Appuyez sur N pour scanner.`;
      reportList.appendChild(empty);
    } else {
      const reportGrid = document.createElement("div");
      reportGrid.style.cssText = "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;width:100%;align-items:stretch;";
      visibleRows.forEach(({ report, facts, resources, resourceTotal, resourceTotalDisplay, forceWeight, forceDisplay, counterEspionageChance, ageMinutes, ageColor, activeMission }) => {
        const card = document.createElement("div");
        card.title = report.rawText || "";
        card.style.cssText = "position:relative;min-width:0;box-sizing:border-box;padding:1px 18px 1px 1px;border:1px solid #8297ab;border-radius:4px;background:linear-gradient(145deg,#202a35,#151c24);box-shadow:0 1px 3px rgba(0,0,0,.4);";
        const isEnemySpy = report.category === "EnnemySpy";
        const rawData = report.rawData || {};

        const contents = document.createElement("div");
        contents.style.cssText = "display:flex;align-items:center;flex-wrap:nowrap;gap:1px;min-width:0;min-height:18px;white-space:nowrap;";

        const addCoordinateLink = (container, coordinatesValue, locationType, title, compact = false) => {
          const normalizedCoordinates = normalizeSpyCoordinates(coordinatesValue);
          const coordinatesLink = document.createElement("a");
          coordinatesLink.href = normalizedCoordinates
            ? getSpyReportNavigationUrl({ coordinates: normalizedCoordinates }, "galaxy")
            : "#";
          coordinatesLink.title = title;
          coordinatesLink.style.cssText = `display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;gap:1px;min-height:17px;box-sizing:border-box;padding:0 ${compact ? 1 : 3}px;border:1px solid #527f88;border-radius:4px;background:#102e36;color:#f2ffff;text-decoration:none;font-size:8px;white-space:nowrap;box-shadow:inset 0 0 2px rgba(83,184,194,.18);`;
          const coordinateLabel = normalizedCoordinates || "?:???:??";
          coordinatesLink.appendChild(document.createTextNode(compact ? coordinateLabel : `[${coordinateLabel}]`));
          if (locationType === "moon") {
            const moonIcon = document.createElement("figure");
            moonIcon.className = "planetIcon moon";
            moonIcon.style.cssText = "display:inline-block;width:10px;height:10px;margin:0;vertical-align:middle;";
            coordinatesLink.appendChild(moonIcon);
          }
          coordinatesLink.addEventListener("click", event => {
            if (!normalizedCoordinates) {
              event.preventDefault();
              return;
            }
            try {
              sessionStorage.setItem(SPY_GALAXY_HIGHLIGHT_KEY, JSON.stringify({ coordinates: normalizedCoordinates }));
            } catch (error) {
              console.error("Impossible de mémoriser la position à surligner.", error);
            }
          });
          container.appendChild(coordinatesLink);
        };
        const coordinatesGroup = document.createElement("span");
        coordinatesGroup.style.cssText = "display:inline-flex;flex:0 0 auto;";
        if (isEnemySpy) {
          const sourceCoordinates = rawData["data-raw-sourceplanetcoordinates"];
          const sourcePlayerName = rawData["data-raw-sourceplayername"] || "Ennemi inconnu";
          const sourcePlayerId = rawData["data-raw-sourceplayerid"] || "inconnu";
          const sourcePlanetId = rawData["data-raw-sourceplanetid"] || "inconnue";
          const sourceLocationType = rawData["data-raw-sourceplanettype"] === "3" ? "moon" : "planet";
          const sourceDetails = [
            `Espionneur : ${sourcePlayerName}`,
            `Coordonnées : ${sourceCoordinates || "inconnues"}`,
            `Type : ${sourceLocationType === "moon" ? "Lune" : "Planète"}`,
            `ID joueur : ${sourcePlayerId}`,
            `ID planète : ${sourcePlanetId}`
          ];
          addCoordinateLink(coordinatesGroup, sourceCoordinates, sourceLocationType, sourceDetails.join("\n"));
        } else {
          addCoordinateLink(
            coordinatesGroup,
            report.coordinates,
            report.locationType,
            "Ouvrir cette position dans la galaxie"
          );
        }
        contents.appendChild(coordinatesGroup);

        const resourcesCell = document.createElement("span");
        resourcesCell.style.cssText = "display:inline-flex;flex:0 0 auto;align-items:center;gap:1px;";
        if (isEnemySpy) {
          addCoordinateLink(
            resourcesCell,
            report.coordinates,
            report.locationType,
            `Position espionnée : ${report.coordinates || "inconnue"} (${report.locationType === "moon" ? "Lune" : "Planète"})`,
            true
          );
        } else if (resourceTotal > 0) {
          const totalLabel = document.createElement("div");
          totalLabel.textContent = resourceTotalDisplay;
          totalLabel.style.cssText = "color:#fff;font:8px Arial,sans-serif;white-space:nowrap;";
          resourcesCell.appendChild(totalLabel);
        }
        contents.appendChild(resourcesCell);

        const forceBadge = document.createElement("span");
        if (isEnemySpy) {
          const chance = counterEspionageChance;
          const hue = chance === null ? 0 : Math.round(chance * 1.2);
          forceBadge.textContent = chance === null ? "--" : `${chance}%`;
          forceBadge.title = chance === null
            ? "Chance de contre-espionnage inconnue"
            : `Chance de contre-espionnage détectée : ${chance}%`;
          forceBadge.style.cssText = `display:inline-flex;flex:0 0 auto;box-sizing:border-box;min-width:29px;min-height:17px;align-items:center;justify-content:center;padding:0 2px;border:1px solid ${chance === null ? "#aeb9c4" : `hsl(${hue},65%,58%)`};border-radius:12px;background:${chance === null ? "#4b5563" : `hsl(${hue},72%,30%)`};color:#fff;font:bold 8px Arial,sans-serif;text-shadow:0 1px 1px rgba(0,0,0,.8);box-shadow:0 1px 2px rgba(0,0,0,.4);`;
        } else {
          const hasForces = forceWeight > 0;
          forceBadge.textContent = `${hasForces ? "⚔" : "✓"} ${forceDisplay}`;
          forceBadge.title = `🚀 Flotte : ${facts.fleet.count} unité(s) — 🛡 Défense : ${facts.defense.count} unité(s) — poids total`;
          forceBadge.style.cssText = `display:inline-flex;flex:0 0 auto;box-sizing:border-box;min-width:29px;min-height:17px;align-items:center;justify-content:center;gap:1px;padding:0 2px;border:1px solid ${hasForces ? "#d97870" : "#59c894"};border-radius:12px;background:${hasForces ? "#7f1d1d" : "#14532d"};color:#fff;font:bold 8px Arial,sans-serif;white-space:nowrap;text-shadow:0 1px 1px rgba(0,0,0,.8);box-shadow:0 1px 2px rgba(0,0,0,.4);`;
        }
        contents.appendChild(forceBadge);

        const ageBadge = document.createElement("span");
        ageBadge.textContent = ageMinutes === null ? "--" : ageMinutes > 60 ? ">>" : String(ageMinutes).padStart(2, "0");
        const reportIsActive = Date.parse(report.expiresAt) > Date.now();
        ageBadge.title = ageMinutes === null ? "Date du rapport inconnue" : `${ageMinutes} minute(s)`;
        ageBadge.style.cssText = `display:inline-flex;flex:0 0 auto;box-sizing:border-box;width:17px;height:17px;align-items:center;justify-content:center;border:1px solid ${reportIsActive ? "#63c995" : "#aeb9c4"};border-radius:50%;background:${ageColor};color:#fff;font:8px Arial,sans-serif;font-weight:bold;text-shadow:0 1px 2px #000;box-shadow:0 1px 2px rgba(0,0,0,.45);`;
        contents.appendChild(ageBadge);

        if (isEnemySpy) {
          const categoryBadge = document.createElement("span");
          categoryBadge.textContent = "⚠";
          categoryBadge.title = "Ennemi — rapport d'espionnage ennemi";
          categoryBadge.style.cssText = "display:inline-flex;flex:0 0 auto;box-sizing:border-box;width:17px;height:17px;align-items:center;justify-content:center;border:1px solid #d5b44c;border-radius:50%;background:#7d1111;color:#fff;font-size:10px;font-weight:bold;text-shadow:0 1px 2px #000;box-shadow:0 1px 2px rgba(0,0,0,.45);";
          contents.appendChild(categoryBadge);
        }

        const appendLootSuperscript = statusBadge => {
          if (isEnemySpy || report.lootPercent == null) return;
          statusBadge.style.position = "relative";
          statusBadge.style.overflow = "visible";
          const lootSuperscript = document.createElement("sup");
          lootSuperscript.textContent = String(report.lootPercent);
          lootSuperscript.style.cssText = "position:absolute;top:-2px;right:-2px;z-index:1;padding:0 1px;border:1px solid rgba(255,255,255,.65);border-radius:3px;background:#1b2733;color:#fff;font:bold 6px/1 Arial,sans-serif;text-shadow:0 1px 2px #000;white-space:nowrap;pointer-events:none;";
          statusBadge.appendChild(lootSuperscript);
        };

        if (activeMission) {
          const activeIcon = document.createElement("span");
          activeIcon.textContent = "🚀";
          activeIcon.title = `${activeMission.missionId === "6" ? "Espionnage" : "Attaque"} en cours${activeMission.returning ? " (retour)" : " (aller)"}`;
          activeIcon.style.cssText = "display:inline-flex;flex:0 0 auto;width:17px;height:17px;align-items:center;justify-content:center;border:1px solid #63c995;border-radius:50%;background:#174c35;font-size:10px;box-shadow:0 1px 2px rgba(0,0,0,.45);";
          appendLootSuperscript(activeIcon);
          contents.appendChild(activeIcon);
        } else {
          const waitingLink = document.createElement("a");
          waitingLink.href = getSpyReportNavigationUrl(report, "fleetdispatch", 1);
          waitingLink.textContent = "⏳";
          waitingLink.title = "En attente — préparer une attaque avec les vaisseaux sélectionnés";
          waitingLink.style.cssText = "display:inline-flex;flex:0 0 auto;width:17px;height:17px;align-items:center;justify-content:center;border:1px solid #d6aa4d;border-radius:50%;background:#513b12;font-size:10px;text-decoration:none;box-shadow:0 1px 2px rgba(0,0,0,.45);";
          appendLootSuperscript(waitingLink);
          waitingLink.addEventListener("click", event => {
            event.preventDefault();
            window.location.href = getSpyReportNavigationUrl(report, "fleetdispatch", 1);
          });
          contents.appendChild(waitingLink);
        }

        if (!isEnemySpy) {
          const spyLink = document.createElement("button");
          spyLink.type = "button";
          spyLink.className = "icon icon_eye";
          spyLink.title = "Lancer l'espionnage de cette cible";
          spyLink.setAttribute("aria-label", spyLink.title);
          spyLink.style.cssText = "flex:0 0 auto;box-sizing:border-box;width:17px;height:17px;padding:0;border:1px solid #82aaca;border-radius:50%;background:#173451;vertical-align:middle;box-shadow:0 1px 2px rgba(0,0,0,.45);";
          const coordinates = String(report.coordinates || "").match(/^(\d{1,2}):(\d{1,3}):(\d{1,2})$/);
          if (coordinates) {
            const targetType = Number(report.targetPlanetType || (report.locationType === "moon" ? 3 : 1));
            spyLink.setAttribute(
              "onclick",
              `sendShipsWithPopup(6,${coordinates[1]},${coordinates[2]},${coordinates[3]},${targetType},100); return false;`
            );
          }
          contents.appendChild(spyLink);
        }

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "icon icon_trash";
        deleteButton.title = `Supprimer ce rapport de ${selectedSpyReportCategory}`;
        deleteButton.setAttribute("aria-label", deleteButton.title);
        deleteButton.style.cssText = "position:absolute;top:1px;right:1px;width:15px;height:15px;padding:0;border:1px solid #a4777c;border-radius:3px;background-color:#482126;cursor:pointer;";
        deleteButton.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          if (!window.deleteInfoComptePlusSpyReport(report.key)) {
            showNotification("Impossible de supprimer ce rapport sauvegardé.","error","Spy reports");
            return;
          }
          renderSpyReportList();
        });
        card.append(contents, deleteButton);
        reportGrid.appendChild(card);
      });
      reportList.appendChild(reportGrid);
    }
    reportSection.appendChild(reportList);
    const messagesContainer = document.getElementById("messages");
    if (!messagesContainer) {
      console.error("Conteneur #messages introuvable pour afficher les rapports d'espionnage.");
      showNotification("Impossible d'afficher les rapports : conteneur des messages introuvable.","error","Spy reports");
      return;
    }
    if (spyReportViewElement && spyReportViewElement.parentNode === messagesContainer) {
      messagesContainer.replaceChild(reportSection, spyReportViewElement);
    } else {
      if (!messageHolderForReports || messageHolderForReports.parentNode !== messagesContainer) {
        messageHolderForReports = messagesContainer.querySelector(".messagesHolder");
      }
      if (!messageHolderForReports || messageHolderForReports.parentNode !== messagesContainer) {
        console.error("Conteneur messagesHolder introuvable pour afficher les rapports d'espionnage.");
        showNotification("Impossible d'afficher les rapports : messagesHolder introuvable.","error","Spy reports");
        return;
      }
      messagesContainer.replaceChild(reportSection, messageHolderForReports);
    }
    spyReportViewElement = reportSection;
  }

  function setSpyMessagesExpanded(messagesContainer, expanded) {
    const messageContent = messagesContainer.closest(".messageContent");
    const messageHolder = messageHolderForReports || messagesContainer.querySelector(".messagesHolder");
    const elements = [messagesContainer, messageContent, messageHolder].filter(Boolean);

    if (expanded) {
      if (!spyMessagesOriginalStyles) {
        spyMessagesOriginalStyles = elements.map(element => ({
          element,
          height: element.style.height,
          maxHeight: element.style.maxHeight,
          overflow: element.style.overflow,
          overflowY: element.style.overflowY
        }));
      }
      elements.forEach(element => {
        element.style.height = "auto";
        element.style.maxHeight = "none";
        element.style.overflow = "visible";
        element.style.overflowY = "visible";
      });
      return;
    }

    if (!spyMessagesOriginalStyles) return;
    spyMessagesOriginalStyles.forEach(saved => {
      saved.element.style.height = saved.height;
      saved.element.style.maxHeight = saved.maxHeight;
      saved.element.style.overflow = saved.overflow;
      saved.element.style.overflowY = saved.overflowY;
    });
    spyMessagesOriginalStyles = null;
  }

  window.toggleInfoComptePlusSpyReportView = function(visible) {
    const messagesContainer = document.getElementById("messages");
    if (!messagesContainer) {
      console.error("Conteneur #messages introuvable.");
      showNotification("Impossible d'accéder au conteneur des messages.","error","Spy reports");
      return false;
    }

    if (visible) {
      if (!spyReportViewElement || spyReportViewElement.parentNode !== messagesContainer) {
        const currentMessagesHolder = messagesContainer.querySelector(".messagesHolder");
        if (currentMessagesHolder) {
          messageHolderForReports = currentMessagesHolder;
        } else if (!messageHolderForReports || messageHolderForReports.parentNode !== messagesContainer) {
          messageHolderForReports = document.createElement("div");
          messageHolderForReports.className = "messagesHolder";
          messagesContainer.appendChild(messageHolderForReports);
        }
      }
      setSpyMessagesExpanded(messagesContainer, true);
      window.setInfoComptePlusSpyReportsVisible(true);
      renderSpyReportList();
      const reportViewMounted = Boolean(spyReportViewElement && spyReportViewElement.parentNode === messagesContainer);
      if (!reportViewMounted) {
        window.setInfoComptePlusSpyReportsVisible(false);
        setSpyMessagesExpanded(messagesContainer, false);
      }
      return reportViewMounted;
    }

    if (spyReportViewElement && spyReportViewElement.parentNode === messagesContainer) {
      if (!messageHolderForReports) {
        console.error("Le conteneur messagesHolder d'origine est introuvable.");
        showNotification("Impossible de revenir aux messages d'origine.","error","Spy reports");
        return false;
      }
      messagesContainer.replaceChild(messageHolderForReports, spyReportViewElement);
      spyReportViewElement = null;
    }
    setSpyMessagesExpanded(messagesContainer, false);
    window.setInfoComptePlusSpyReportsVisible(false);
    return true;
  };

  // Actualisation de la partie flotte
  function refreshFleetDisplay(force = false) {
    // Actualisation uniquement en mode OK
    if ((!enabled || pending > 0) && !force) return;

    // Capture l'heure de cette actualisation
    lastFleetRefresh = new Date();

    const stats = getFleetStats();

    fleetButton.textContent =
      `Flottes Actives (${stats.active}/${stats.returning}) ${detailsVisible ? "▲" : "▼"}`;

    renderFleetDetails(stats);

    fleetButton.style.display = "block";

    fleetDetails.style.display =
      detailsVisible ? "block" : "none";
  }

  // Actualisation générale
  function render() {
    if (!slotsToggle.checked) {
      refreshSlotsDisplay();
    }

    if (!enabled) {
      status.textContent = "OFF";
      status.style.color = "#aaa";

      fleetButton.style.display = "none";
      fleetDetails.style.display = "none";
      return;
    }

    if (pending > 0) {
      status.textContent =
        `Loading... (${pending}/${ok}/${ko})`;

      status.style.color = "orange";

      fleetButton.style.display = "none";
      fleetDetails.style.display = "none";
      return;
    }

    status.textContent = `OK (0/${ok}/${ko})`;
    status.style.color = "#00ff00";

    refreshFleetDisplay();
  }

  // Début d'une requête
  function startRequest() {
    pageRequestsPending++;
    setPageLoadIndicator("loading");
    if (!enabled) return null;

    clearTimeout(idleTimer);

    if (pending === 0) {
      ok = 0;
      ko = 0;
      generation++;
    }

    pending++;
    render();

    return generation;
  }

  // Fin d'une requête
  function finishRequest(success, trackedGeneration) {
    pageRequestsPending = Math.max(0, pageRequestsPending - 1);
    if (pageRequestsPending === 0) {
      setPageLoadIndicator("loaded");
    }
    if (trackedGeneration === null) return;
    if (trackedGeneration !== generation) return;
    if (!enabled) return;

    pending = Math.max(0, pending - 1);

    if (success) {
      ok++;
    } else {
      ko++;
    }

    render();

    if (pending === 0) {
      idleTimer = setTimeout(() => {
        if (enabled && pending === 0) {
          render();
        }
      }, IDLE_DELAY);
    }
  }

  // Interception de fetch
  const originalFetch = window.fetch;

  window.fetch = function (...args) {
    const trackedGeneration = startRequest();

    let promise;

    try {
      promise = originalFetch.apply(this, args);
    } catch (error) {
      finishRequest(false, trackedGeneration);
      throw error;
    }

    return promise.then(
      response => {
        finishRequest(response.ok, trackedGeneration);
        return response;
      },
      error => {
        finishRequest(false, trackedGeneration);
        throw error;
      }
    );
  };

  // Interception de XMLHttpRequest
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (...args) {
    return originalXHROpen.apply(this, args);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    const trackedGeneration = startRequest();

    this.addEventListener("loadend", () => {
      const success =
        this.status >= 200 && this.status < 400;

      finishRequest(success, trackedGeneration);
    }, { once: true });

    try {
      return originalXHRSend.apply(this, args);
    } catch (error) {
      finishRequest(false, trackedGeneration);
      throw error;
    }
  };

  async function waitForActivityIdle(runId) {
    let idleSince = null;
    while (runId === activityRunId) {
      if (document.readyState === "complete" && pageRequestsPending === 0) {
        if (idleSince === null) idleSince = Date.now();
        if (Date.now() - idleSince >= 500) return true;
      } else {
        idleSince = null;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return false;
  }

  let activityRunId = 0;
  let activityTimer = null;
  let activityTimerResolve = null;
  let activityRunner = false;

  function createEmptyActivityResourceSummary(cycleId = null) {
    return {
      cycleId,
      totals: { metal: 0, crystal: 0, deuterium: 0 },
      countedTargets: [],
      completedCycleId: null,
      updatedAt: null,
      completion: null
    };
  }

  function isValidActivityResourceSummary(summary) {
    return summary
      && typeof summary === "object"
      && summary.totals
      && ["metal", "crystal", "deuterium"].every(resource =>
        Number.isSafeInteger(summary.totals[resource]) && summary.totals[resource] >= 0
      )
      && Array.isArray(summary.countedTargets)
      && summary.countedTargets.every(target => typeof target === "string")
      && (summary.cycleId === null || typeof summary.cycleId === "string")
      && (summary.completedCycleId === null || typeof summary.completedCycleId === "string")
      && (summary.updatedAt === null || typeof summary.updatedAt === "string")
      && (summary.completion == null || (
        Number.isSafeInteger(summary.completion.durationMs)
          && summary.completion.durationMs >= 0
          && Number.isSafeInteger(summary.completion.planetsScanned)
          && summary.completion.planetsScanned >= 0
          && Number.isSafeInteger(summary.completion.moonsScanned)
          && summary.completion.moonsScanned >= 0
      ));
  }

  function loadActivityResourceSummary() {
    let serializedSummary;
    try {
      serializedSummary = sessionStorage.getItem(ACTIVITY_RESOURCE_SUMMARY_KEY);
    } catch (error) {
      console.error("Impossible de lire le total des ressources Activity.", error);
      showNotification("Impossible de lire le total des ressources Activity.", "error", "Activity");
      return null;
    }
    if (!serializedSummary) return createEmptyActivityResourceSummary();

    try {
      const summary = JSON.parse(serializedSummary);
      if (!isValidActivityResourceSummary(summary)) {
        throw new Error("Format du total des ressources Activity invalide.");
      }
      return summary;
    } catch (error) {
      console.error("Impossible de lire le total des ressources Activity.", error);
      showNotification("Le total des ressources Activity est invalide.", "error", "Activity");
      return null;
    }
  }

  function formatActivityResource(value) {
    return value.toLocaleString("fr-FR");
  }

  function formatActivityResourceTimestamp(value) {
    const date = value ? new Date(value) : null;
    if (!date || isNaN(date.getTime())) return "--/--/---- --:--:--";
    const pad = number => String(number).padStart(2, "0");
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function formatActivityDuration(durationMs) {
    const totalSeconds = Math.floor(durationMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return [hours, minutes, seconds]
      .map(value => String(value).padStart(2, "0"))
      .join(":");
  }

  function renderActivityCompletionSummary(summary) {
    const completion = summary && summary.completion;
    if (!completion) {
      activityCompletionSummaryElement.textContent = "";
      activityCompletionSummaryElement.style.display = "none";
      return;
    }

    activityCompletionSummaryElement.textContent =
      `Durée totale : ${formatActivityDuration(completion.durationMs)}`
      + `\nP ${completion.planetsScanned} / M ${completion.moonsScanned}`;
    activityCompletionSummaryElement.style.whiteSpace = "pre-line";
    activityCompletionSummaryElement.style.display = "block";
  }

  function renderActivityResourceSummary(summary) {
    if (!summary) {
      Object.values(activityResourceValues).forEach(cell => {
        cell.textContent = "Indisponible";
      });
      activityResourceTimestampElement.textContent = "Actualisé : --/--/---- --:--:--";
      return;
    }
    ["metal", "crystal", "deuterium"].forEach(resource => {
      activityResourceValues[resource].textContent = formatActivityResource(summary.totals[resource]);
    });
    activityResourceTimestampElement.textContent =
      `Actualisé : ${formatActivityResourceTimestamp(summary.updatedAt)}`;
  }

  function saveActivityResourceSummary(summary) {
    try {
      sessionStorage.setItem(ACTIVITY_RESOURCE_SUMMARY_KEY, JSON.stringify(summary));
      renderActivityResourceSummary(summary);
      renderActivityCompletionSummary(summary);
      return true;
    } catch (error) {
      console.error("Impossible d'enregistrer le total des ressources Activity.", error);
      showNotification("Impossible d'enregistrer le total des ressources Activity.", "error", "Activity");
      return false;
    }
  }

  function readActivityResource(resourceId, boxId) {
    const rawValue = document.querySelector(`#${resourceId}[data-raw]`);
    const rawText = rawValue && rawValue.getAttribute("data-raw");
    const value = rawText !== null && /^\d+$/.test(rawText)
      ? Number(rawText)
      : NaN;
    if (Number.isSafeInteger(value) && value >= 0) return value;

    const tooltip = document.getElementById(boxId);
    const tooltipTitle = tooltip && tooltip.getAttribute("data-tooltip-title");
    const tooltipDocument = tooltipTitle
      ? new DOMParser().parseFromString(tooltipTitle, "text/html")
      : null;
    const availableValue = tooltipDocument
      && tooltipDocument.querySelector(".resourceTooltip tr td span");
    const fallbackDigits = availableValue && availableValue.textContent.replace(/[^\d]/g, "");
    const fallbackValue = fallbackDigits ? Number(fallbackDigits) : NaN;
    return Number.isSafeInteger(fallbackValue) && fallbackValue >= 0 ? fallbackValue : null;
  }

  function getCurrentPlanetResourceTotals() {
    const totals = {
      metal: readActivityResource("resources_metal", "metal_box"),
      crystal: readActivityResource("resources_crystal", "crystal_box"),
      deuterium: readActivityResource("resources_deuterium", "deuterium_box")
    };
    return Object.values(totals).every(value => value !== null) ? totals : null;
  }

  function getFleetShipmentTotals(row) {
    const tooltipElement = row.querySelector("td.icon_movement_reserve [data-tooltip-title], td.icon_movement [data-tooltip-title]");
    const tooltipHtml = tooltipElement && tooltipElement.getAttribute("data-tooltip-title");
    if (!tooltipHtml) return null;

    const tooltipDocument = new DOMParser().parseFromString(tooltipHtml, "text/html");
    if (!tooltipDocument.querySelector(".fleetinfo")) return null;
    const totals = { metal: 0, crystal: 0, deuterium: 0 };
    let invalidShipmentValue = false;
    tooltipDocument.querySelectorAll(".fleetinfo tr").forEach(shipmentRow => {
      const cells = shipmentRow.querySelectorAll("td");
      if (cells.length < 2) return;
      const label = cells[0].textContent.trim().replace(/:$/, "").toLowerCase();
      const resource = /^(metal|m[eé]tal)$/.test(label)
        ? "metal"
        : (/^(crystal|cristal)$/.test(label)
          ? "crystal"
          : (/^(deuterium|deut[eé]rium)$/.test(label) ? "deuterium" : null));
      if (!resource) return;

      const valueText = cells[cells.length - 1].textContent.trim();
      const digits = valueText.replace(/[^\d]/g, "");
      const value = digits ? Number(digits) : NaN;
      if (!Number.isSafeInteger(value) || value < 0) {
        invalidShipmentValue = true;
        return;
      }
      totals[resource] = value;
    });

    return invalidShipmentValue ? null : totals;
  }

  function getInFlightResourceTotals() {
    const eventbox = document.getElementById("eventboxContent");
    if (!eventbox) {
      console.error("Conteneur #eventboxContent introuvable pour compter les ressources des flottes.");
      showNotification("Impossible de compter les ressources des flottes : eventboxContent introuvable.", "error", "Activity");
      return null;
    }

    const rows = Array.from(eventbox.querySelectorAll("tr.eventFleet"))
      .filter(row => !isFleetDone(row));
    const rowsById = new Map();
    rows.forEach(row => {
      const match = row.id.match(/^eventRow-(\d+)$/);
      if (!match || !["true", "false"].includes(row.getAttribute("data-return-flight"))) {
        console.error("Identifiant ou sens de vol invalide dans eventboxContent.", row);
        showNotification("Impossible d'identifier une flotte en vol pour le total Activity.", "error", "Activity");
        return;
      }
      rowsById.set(Number(match[1]), row);
    });
    if (rowsById.size !== rows.length) return null;

    const totals = { metal: 0, crystal: 0, deuterium: 0 };
    const countedIds = new Set();
    for (const row of rows) {
      const match = row.id.match(/^eventRow-(\d+)$/);
      const id = Number(match[1]);
      if (countedIds.has(id)) continue;

      const isReturning = row.getAttribute("data-return-flight") === "true";
      if (isReturning) {
        const sendingRow = rowsById.get(id - 1);
        if (sendingRow && sendingRow.getAttribute("data-return-flight") === "false") {
          countedIds.add(id);
          continue;
        }
      }

      const pairedReturn = !isReturning
        && row.getAttribute("data-return-flight") === "false"
        ? rowsById.get(id + 1)
        : null;
      countedIds.add(id);
      if (pairedReturn) countedIds.add(id + 1);

      const rowWithShipment = row.querySelector("td.icon_movement_reserve, td.icon_movement")
        ? row
        : (pairedReturn && pairedReturn.querySelector("td.icon_movement_reserve, td.icon_movement"));
      if (!rowWithShipment) continue;

      const shipment = getFleetShipmentTotals(rowWithShipment);
      if (!shipment) {
        console.error("Impossible de lire les ressources transportées d'une flotte.", rowWithShipment);
        showNotification("Impossible de lire les ressources d'une flotte en vol ; Activity a été arrêtée.", "error", "Activity");
        return null;
      }
      totals.metal += shipment.metal;
      totals.crystal += shipment.crystal;
      totals.deuterium += shipment.deuterium;
    }
    return totals;
  }

  const savedActivityResourceSummary = loadActivityResourceSummary();
  renderActivityResourceSummary(savedActivityResourceSummary);
  renderActivityCompletionSummary(savedActivityResourceSummary);

  const savedDataScanState = readDataScanState();
  if (savedDataScanState) {
    dataTimeRefreshInput.value = String(savedDataScanState.refresh);
    dataGalaxySelect.value = String(savedDataScanState.galaxy);
    dataSystemInput.value = String(savedDataScanState.system);
    updateDataScanCounter(savedDataScanState.count);
    dataScanStartedAt = savedDataScanState.startedAt;
    updateDataScanElapsed();
    if (savedDataScanState.active) {
      dataSwitch.input.checked = true;
      dataSwitch.sync();
      startDataScanElapsed(savedDataScanState.startedAt);
      runDataScanStep();
    }
  }

  function collectActivityTargetResources(state, target) {
    const summary = loadActivityResourceSummary();
    if (!summary || summary.cycleId !== state.cycleId) {
      console.error("Le total des ressources ne correspond pas au cycle Activity en cours.");
      showNotification("Le total des ressources ne correspond pas au cycle Activity en cours.", "error", "Activity");
      return false;
    }

    const targetKey = `${target.type}:${target.id}`;
    if (summary.countedTargets.includes(targetKey)) return true;

    const resources = getCurrentPlanetResourceTotals();
    if (!resources) {
      console.error("Compteurs Metal/Cristal/Deuterium introuvables ou invalides pour la cible Activity.", target);
      showNotification("Impossible de lire les ressources de la planète ou lune ; Activity a été arrêtée.", "error", "Activity");
      return false;
    }

    summary.totals.metal += resources.metal;
    summary.totals.crystal += resources.crystal;
    summary.totals.deuterium += resources.deuterium;
    summary.countedTargets.push(targetKey);
    summary.updatedAt = new Date().toISOString();
    return saveActivityResourceSummary(summary);
  }

  function addInFlightResourcesToActivitySummary(cycleId) {
    const summary = loadActivityResourceSummary();
    if (!summary || summary.cycleId !== cycleId) {
      console.error("Le total des ressources ne correspond pas au cycle Activity terminé.");
      showNotification("Le total des ressources ne correspond pas au cycle Activity terminé.", "error", "Activity");
      return false;
    }
    if (summary.completedCycleId === cycleId) return true;

    const fleetResources = getInFlightResourceTotals();
    if (!fleetResources) return false;
    summary.totals.metal += fleetResources.metal;
    summary.totals.crystal += fleetResources.crystal;
    summary.totals.deuterium += fleetResources.deuterium;
    summary.completedCycleId = cycleId;
    summary.updatedAt = new Date().toISOString();
    return saveActivityResourceSummary(summary);
  }

  function captureFleetSlotCapacities() {
    const capacities = getLiveSlotCapacities();
    if (!capacities) {
      console.error("Compteurs des slots Flottes/Expéditions introuvables ou invalides dans Fleet.");
      showNotification("Impossible de lire les capacités des slots dans Fleet/Flotte.", "error", "MaxSlot");
      return false;
    }

    if (!persistSlotCapacities(capacities)) return false;
    slotCapacities = capacities;
    showNotification(
      `FleetSlots set to : <br>Fleet: ${capacities.fleet}<br>Expeditions: ${capacities.expedition}<br>${formatTimestamp(new Date())}`,
      "info",
      "MaxSlot"
    );
    return true;
  }

  function getActivityState() {
    let serializedState;
    try {
      serializedState = sessionStorage.getItem(ACTIVITY_STORAGE_KEY);
    } catch (error) {
      console.error("Impossible de lire la progression Activity.", error);
      showNotification("Impossible de lire la progression Activity.", "error", "Activity");
      return null;
    }
    if (!serializedState) return null;

    try {
      const state = JSON.parse(serializedState);
      if (!state
          || !Array.isArray(state.targets)
          || !state.targets.every(target => target
            && (target.type === "planet" || target.type === "moon")
            && typeof target.id === "string"
            && /^\d+$/.test(target.id))
          || !Number.isInteger(state.nextIndex)
          || state.nextIndex < 0
          || state.nextIndex > state.targets.length) {
        throw new Error("État Activity invalide.");
      }
      let stateNeedsSave = false;
      if (typeof state.cycleId !== "string" || !state.cycleId) {
        state.cycleId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const summary = createEmptyActivityResourceSummary(state.cycleId);
        if (!saveActivityResourceSummary(summary)) return null;
        stateNeedsSave = true;
      }
      if (!Number.isSafeInteger(state.startedAt) || state.startedAt < 0) {
        state.startedAt = Date.now();
        stateNeedsSave = true;
      }
      if (typeof state.fleetPreparationPending !== "boolean") {
        state.fleetPreparationPending = false;
        stateNeedsSave = true;
      }
      if (stateNeedsSave) {
        sessionStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(state));
      }
      return state;
    } catch (error) {
      console.error("Impossible de lire la progression Activity.", error);
      showNotification("La progression Activity est invalide et a été arrêtée.", "error", "Activity");
      sessionStorage.removeItem(ACTIVITY_STORAGE_KEY);
      return null;
    }
  }

  function stopActivity() {
    const state = getActivityState();
    if (state) {
      const summary = loadActivityResourceSummary();
      if (summary && summary.cycleId === state.cycleId) {
        const countedTargets = summary.countedTargets;
        summary.completion = {
          durationMs: Math.max(0, Date.now() - state.startedAt),
          planetsScanned: countedTargets.filter(target => target.startsWith("planet:")).length,
          moonsScanned: countedTargets.filter(target => target.startsWith("moon:")).length
        };
        summary.updatedAt = new Date().toISOString();
        saveActivityResourceSummary(summary);
      }
    }

    activityRunId++;
    if (activityTimer !== null) {
      clearTimeout(activityTimer);
      activityTimer = null;
      if (activityTimerResolve) {
        activityTimerResolve();
        activityTimerResolve = null;
      }
    }
    sessionStorage.removeItem(ACTIVITY_STORAGE_KEY);
    activityToggle.checked = false;
    activitySwitch.sync();
    clearActivityStatus();
  }

  function startActivity() {
    clearActivityStatus();
    const fleetLink = Array.from(document.querySelectorAll(
      '#menuTable a.menubutton[href*="component=fleetdispatch"]'
    )).find(link => {
      const label = link.querySelector(".textlabel");
      return label && /^(fleet|flotte)$/i.test(label.textContent.trim());
    });
    const planetContainers = Array.from(
      document.querySelectorAll("#planetList .smallplanet:not(.ogl-summary)")
    );
    const planetLinks = planetContainers
      .map(container => container.querySelector("a.planetlink"))
      .filter(Boolean);
    const moonLinks = planetContainers
      .map(container => container.querySelector("a.moonlink"))
      .filter(Boolean);
    const getTargetId = link => {
      const targetId = new URL(link.href, window.location.href).searchParams.get("cp");
      return targetId && /^\d+$/.test(targetId) ? targetId : null;
    };
    const targets = [
      ...planetLinks.map(link => ({ type: "planet", id: getTargetId(link) })),
      ...moonLinks.map(link => ({ type: "moon", id: getTargetId(link) }))
    ];

    if (!fleetLink || targets.length === 0 || targets.some(target => !target.id)) {
      activityToggle.checked = false;
      activitySwitch.sync();
      console.error("Lien Fleet ou identifiants des planètes/lunes introuvables ; Activity n'a pas démarré.");
      showNotification("Impossible de démarrer Activity : menu Fleet ou identifiants des planètes/lunes introuvables.", "error", "Activity");
      return;
    }

    const cycleId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (!saveActivityResourceSummary(createEmptyActivityResourceSummary(cycleId))) {
      activityToggle.checked = false;
      activitySwitch.sync();
      return;
    }

    activityRunId++;
    const state = {
      targets,
      nextIndex: 0,
      cycleId,
      startedAt: Date.now(),
      fleetPreparationPending: true
    };
    try {
      sessionStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      activityToggle.checked = false;
      activitySwitch.sync();
      console.error("Impossible d'enregistrer la progression Activity.", error);
      showNotification("Impossible d'enregistrer la progression Activity.", "error", "Activity");
      return;
    }

    fleetLink.click();
    setTimeout(() => runActivityStep(), 150);
  }

  function findActivityTargetLink(target) {
    if (target.type === "planet") {
      const planetContainer = document.getElementById(`planet-${target.id}`);
      return planetContainer && planetContainer.querySelector("a.planetlink");
    }

    return Array.from(document.querySelectorAll(
      "#planetList .smallplanet:not(.ogl-summary) a.moonlink"
    )).find(link => {
      const targetId = new URL(link.href, window.location.href).searchParams.get("cp");
      return targetId === target.id;
    });
  }

  async function runActivityStep() {
    if (activityRunner) return;
    const initialState = getActivityState();
    if (!initialState) return;

    const runId = activityRunId;
    activityRunner = true;
    try {
      if (!(await waitForActivityIdle(runId)) || runId !== activityRunId) return;

      const state = getActivityState();
      if (!state) return;
      const displayedLastAction = Boolean(state.lastAction);
      if (state.fleetPreparationPending) {
        if (currentPage !== "fleetdispatch") {
          console.error("La préparation initiale Activity n'a pas atteint la page Fleet.");
          showNotification("Activity n'a pas pu exécuter la préparation sur Fleet.", "error", "Activity");
          stopActivity();
          return;
        }

        captureFleetSlotCapacities();
        state.fleetPreparationPending = false;
        try {
          sessionStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(state));
        } catch (error) {
          console.error("Impossible d'enregistrer la préparation initiale Activity.", error);
          showNotification("Impossible d'enregistrer l'état Activity après la préparation Fleet.", "error", "Activity");
          stopActivity();
          return;
        }
      }

      if (state.lastAction) {
        const lastAction = state.lastAction;
        const previousTarget = state.targets[state.nextIndex - 1];
        if (previousTarget && !collectActivityTargetResources(state, previousTarget)) {
          stopActivity();
          return;
        }

        state.lastAction = null;
        try {
          sessionStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(state));
        } catch (error) {
          console.error("Impossible de sauvegarder l'état Activity après notification.", error);
          showNotification("Impossible de sauvegarder l'état Activity.", "error", "Activity");
          stopActivity();
          return;
        }
        setActivityStatus(
          lastAction.type || (previousTarget && previousTarget.type),
          lastAction.name,
          lastAction.delay
        );
      }
      if (state.nextIndex >= state.targets.length) {
        if (!addInFlightResourcesToActivitySummary(state.cycleId)) {
          stopActivity();
          return;
        }
        const firstPlanet = state.targets.find(target => target.type === "planet");
        const firstPlanetLink = firstPlanet && findActivityTargetLink(firstPlanet);
        activityTimer = setTimeout(() => {
          activityTimer = null;
          stopActivity();
          if (firstPlanetLink) {
            firstPlanetLink.click();
          } else {
            console.error("Première planète introuvable après le parcours Activity.");
            showNotification("Le parcours est terminé, mais la première planète est introuvable.", "error", "Activity");
          }
        }, displayedLastAction ? 500 : 0);
        return;
      }

      const delay = activityMinDelay + Math.floor(Math.random() * 501);
      await new Promise(resolve => {
        activityTimerResolve = resolve;
        activityTimer = setTimeout(() => {
          activityTimer = null;
          activityTimerResolve = null;
          resolve();
        }, delay);
      });
      if (runId !== activityRunId) return;

      const currentState = getActivityState();
      if (!currentState) return;
      const target = currentState.targets[currentState.nextIndex];
      const targetLink = findActivityTargetLink(target);
      if (!targetLink) {
        console.error("Lien de destination Activity introuvable :", target);
        showNotification("Une planète ou une lune est introuvable ; Activity a été arrêtée.", "error", "Activity");
        stopActivity();
        return;
      }

      currentState.nextIndex++;
      const nameElement = target.type === "planet"
        ? targetLink.querySelector(".planet-name")
        : targetLink.querySelector("img[alt]");
      currentState.lastAction = {
        type: target.type,
        name: nameElement
          ? (target.type === "planet" ? nameElement.textContent : nameElement.getAttribute("alt")).trim()
          : target.id,
        delay
      };
      try {
        sessionStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(currentState));
      } catch (error) {
        console.error("Impossible de sauvegarder la progression Activity.", error);
        showNotification("Impossible de sauvegarder la progression Activity.", "error", "Activity");
        stopActivity();
        return;
      }
      targetLink.click();
      setTimeout(() => {
        if (runId === activityRunId) runActivityStep();
      }, 150);
    } finally {
      activityRunner = false;
    }
  }

  const savedActivityState = getActivityState();
  if (savedActivityState) {
    activityToggle.checked = true;
    activitySwitch.sync();
    runActivityStep();
  }
  if (slotsToggle.checked) {
    slotsSwitch.sync();
    startSlotsMonitor(false);
  }
  // Déplier / replier les détails
  fleetButton.addEventListener("click", () => {
    detailsVisible = !detailsVisible;
    refreshFleetDisplay();
  });

  // Activation / désactivation
  toggle.addEventListener("change", () => {
    enabled = toggle.checked;

    window.OGInfoCompteStorage.set(STORAGE_KEY, enabled);

    clearTimeout(idleTimer);

    generation++;
    pending = 0;
    ok = 0;
    ko = 0;
    detailsVisible = true;

    render();
  });

  // Actualisation automatique toutes les 1583 ms
  // Seulement lorsque le statut API est OK
  setInterval(() => {
    if (enabled && pending === 0) {
      render();
    }
  }, FLEET_REFRESH_INTERVAL);

  // API publique
  window.apiMonitor = {
    getStats() {
      return {
        enabled,
        pending,
        ok,
        ko,
        fleets: getFleetStats(),
        lastFleetRefresh: lastFleetRefresh
          ? formatTimestamp(lastFleetRefresh)
          : null
      };
    },

    enable() {
      toggle.checked = true;
      toggle.dispatchEvent(new Event("change"));
    },

    disable() {
      toggle.checked = false;
      toggle.dispatchEvent(new Event("change"));
    },

    reset() {
      generation++;
      pending = 0;
      ok = 0;
      ko = 0;

      clearTimeout(idleTimer);
      render();
    },

    refreshFleets() {
      refreshFleetDisplay();
    }
  };

  render();
