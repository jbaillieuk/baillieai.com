(function () {
  var dataEl = document.getElementById("munro-map-data");
  var mapEl = document.getElementById("hiking-map");

  if (!dataEl || !mapEl || typeof L === "undefined") {
    return;
  }

  function toRegionClass(value) {
    return String(value || "unknown")
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  var munros = JSON.parse(dataEl.textContent)
    .filter(function (munro) {
      return Number.isFinite(Number(munro.lat)) && Number.isFinite(Number(munro.lng));
    })
    .map(function (munro) {
      return Object.assign({}, munro, {
        lat: Number(munro.lat),
        lng: Number(munro.lng),
        searchText: [
          munro.name,
          munro.region,
          munro.climbedDateLabel,
          munro.companions,
          munro.gridRef
        ].join(" ").toLowerCase()
      });
    });

  if (!munros.length) {
    return;
  }

  var searchInput = document.getElementById("munro-map-search");
  var regionFilter = document.getElementById("munro-region-filter");
  var resetButton = document.getElementById("munro-map-reset");
  var countEl = document.getElementById("munro-map-count");
  var remainingToggle = document.getElementById("munro-show-remaining");
  var markerLayer = L.layerGroup();
  var markers = new Map();
  var munrosById = new Map();
  var activeId = null;

  // Roughly Scotland, with a little slack. Stops the map being zoomed or
  // dragged out to a world view where the pins are meaningless.
  var SCOTLAND = L.latLngBounds([54.4, -9.0], [59.6, 0.2]);

  var map = L.map(mapEl, {
    scrollWheelZoom: true,
    minZoom: 6,
    maxBounds: SCOTLAND,
    maxBoundsViscosity: 0.9
  });

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  markerLayer.addTo(map);

  function createIcon(munro, active) {
    var cls = "munro-marker";

    if (munro.climbed) {
      cls += " munro-marker--" + toRegionClass(munro.region);
    } else {
      cls += " munro-marker--todo";
    }

    if (active) {
      cls += " is-active";
    }

    return L.divIcon({
      className: "munro-marker-icon",
      html: '<span class="' + cls + '"><span class="sr-only">' + escapeHtml(munro.name) + "</span></span>",
      iconSize: munro.climbed ? [28, 28] : [18, 18],
      iconAnchor: munro.climbed ? [14, 14] : [9, 9]
    });
  }

  function listItemFor(id) {
    return document.querySelector('[data-munro-id="' + id + '"]');
  }

  function showRemaining() {
    return !!(remainingToggle && remainingToggle.checked);
  }

  function visibleMunros() {
    var query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    var region = regionFilter ? regionFilter.value : "";

    return munros.filter(function (munro) {
      return (munro.climbed || showRemaining()) &&
        (!query || munro.searchText.indexOf(query) !== -1) &&
        (!region || munro.region === region);
    });
  }

  function partyText(value) {
    if (!value) {
      return "";
    }

    return value === "Solo" ? "Solo" : "With " + value;
  }

  function popupHtml(munro) {
    var party = partyText(munro.companions);

    return [
      '<div class="munro-popup">',
      '<h3>' + escapeHtml(munro.name) + "</h3>",
      '<p class="munro-popup__meta">' + escapeHtml(munro.height) + " m &middot; " + escapeHtml(munro.region) + "</p>",
      munro.climbed
        ? (munro.climbedDateLabel ? "<p>Climbed " + escapeHtml(munro.climbedDateLabel) + "</p>" : "")
          + (party ? "<p>" + escapeHtml(party) + "</p>" : "")
        : '<p class="munro-popup__todo">Not yet climbed</p>',
      "</div>"
    ].join("");
  }

  function fitMap(items, animate) {
    if (!items.length) {
      map.setView([56.6, -4.45], 7, { animate: !!animate });
      return;
    }

    if (items.length === 1) {
      map.setView([items[0].lat, items[0].lng], 11, { animate: !!animate });
      return;
    }

    map.fitBounds(L.latLngBounds(items.map(function (munro) {
      return [munro.lat, munro.lng];
    })), {
      animate: !!animate,
      maxZoom: 11,
      padding: [24, 24]
    });
  }

  function clearActive() {
    if (!activeId) {
      return;
    }

    var activeMunro = munrosById.get(activeId);
    var activeMarker = markers.get(activeId);
    var activeItem = listItemFor(activeId);

    if (activeMunro && activeMarker) {
      activeMarker.setIcon(createIcon(activeMunro, false));
    }

    if (activeItem) {
      activeItem.classList.remove("is-active");
    }

    activeId = null;
  }

  function setActive(id, options) {
    var munro = munrosById.get(id);
    var marker = markers.get(id);
    var item = listItemFor(id);

    if (!munro || !marker || !item) {
      return;
    }

    clearActive();
    activeId = id;
    marker.setIcon(createIcon(munro, true));
    item.classList.add("is-active");

    if (!options || options.pan !== false) {
      map.setView([munro.lat, munro.lng], Math.max(map.getZoom(), 10), {
        animate: true
      });
    }
  }

  function applyFilters(animate) {
    var items = visibleMunros();
    var visibleIds = new Set(items.map(function (munro) {
      return munro.id;
    }));

    markerLayer.clearLayers();

    items.forEach(function (munro) {
      var marker = markers.get(munro.id);

      if (marker) {
        marker.addTo(markerLayer);
      }
    });

    munros.forEach(function (munro) {
      var item = listItemFor(munro.id);

      if (item) {
        item.hidden = !visibleIds.has(munro.id);
      }
    });

    if (countEl) {
      var done = items.filter(function (m) { return m.climbed; }).length;
      countEl.textContent = showRemaining()
        ? done + " climbed, " + (items.length - done) + " to do"
        : done + " shown";
    }

    if (activeId && !visibleIds.has(activeId)) {
      clearActive();
    }

    fitMap(items, animate);
  }

  munros.forEach(function (munro) {
    munrosById.set(munro.id, munro);

    var marker = L.marker([munro.lat, munro.lng], {
      icon: createIcon(munro, false),
      title: munro.name
    }).bindPopup(popupHtml(munro));

    marker.on("click", function () {
      // Highlights the matching row in the list, but deliberately does not
      // scroll to it: the list sits below the map, so scrolling would pull the
      // map off screen just as you were looking at it.
      setActive(munro.id, {
        pan: false
      });
    });

    markers.set(munro.id, marker);
  });

  // Clicking a row selects it on the map, mirroring the marker-to-row link above.
  document.querySelectorAll("[data-munro-id]").forEach(function (item) {
    item.addEventListener("click", function () {
      var id = item.getAttribute("data-munro-id");
      setActive(id);

      var marker = markers.get(id);

      if (marker) {
        marker.openPopup();
      }
    });
  });

  if (searchInput) {
    var searchTimer = null;

    searchInput.addEventListener("input", function () {
      // Without a debounce every keystroke clears the marker layer, rebuilds it
      // and starts a fresh animated fitBounds, so the map lurches while typing.
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        applyFilters(true);
      }, 180);
    });
  }

  if (regionFilter) {
    regionFilter.addEventListener("change", function () {
      syncLegend();
      applyFilters(true);
    });
  }

  if (remainingToggle) {
    remainingToggle.addEventListener("change", function () {
      clearActive();
      applyFilters(true);
    });
  }

  var legendButtons = document.querySelectorAll("[data-region-filter]");

  function syncLegend() {
    var current = regionFilter ? regionFilter.value : "";

    legendButtons.forEach(function (button) {
      button.setAttribute(
        "aria-pressed",
        String(button.getAttribute("data-region-filter") === current)
      );
    });
  }

  // The legend doubles as a filter: clicking a region drives the same
  // <select> the toolbar uses, so there is only one source of truth.
  legendButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var region = button.getAttribute("data-region-filter");

      if (regionFilter) {
        regionFilter.value = regionFilter.value === region ? "" : region;
      }

      clearActive();
      syncLegend();
      applyFilters(true);
    });
  });

  syncLegend();

  if (resetButton) {
    resetButton.addEventListener("click", function () {
      if (searchInput) {
        searchInput.value = "";
      }

      if (regionFilter) {
        regionFilter.value = "";
      }

      if (remainingToggle) {
        remainingToggle.checked = false;
      }

      clearActive();
      syncLegend();
      applyFilters(true);
    });
  }

  applyFilters(false);

  window.setTimeout(function () {
    map.invalidateSize();
    fitMap(visibleMunros(), false);
  }, 150);
}());
