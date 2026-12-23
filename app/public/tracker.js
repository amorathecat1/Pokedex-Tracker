// The catalog and saved catches are loaded before this script.
var grid = document.getElementById("grid");
var filter = "all";
var caughtInGeneration = 0;
var visibleCount = 0;

var appearanceSelect = document.getElementById("appearance");
appearanceSelect.value = appearanceMode;
appearanceSelect.addEventListener("change", function () {
  applyAppearance(appearanceSelect.value);
  storage(appearanceKey, appearanceMode);
});

// Older WebKit may ignore the second argument to classList.toggle.
function setClass(element, name, enabled) {
  if (enabled) element.classList.add(name);
  else element.classList.remove(name);
}

function formatNumber(id) {
  return ("00" + id).slice(-3);
}
NAMES.forEach(function (name, i) {
  var id = i + 1,
    card = document.createElement("button");
  card.className = "card";
  card.dataset.id = id;
  card.innerHTML =
    '<img alt="" loading="lazy"><span class="card-label"><span class="dex-number">#' +
    formatNumber(id) +
    '</span><span class="species-name"></span></span>';
  card.querySelector(".species-name").textContent = name;
  function toggleCard() {
    // Only this card changes. In Need or Have it also leaves the visible list.
    if (caught[id]) delete caught[id];
    else caught[id] = 1;
    setClass(card, "caught", !!caught[id]);
    caughtInGeneration += caught[id] ? 1 : -1;
    if (filter !== "all") {
      card.style.display = "none";
      visibleCount--;
    }
    updateCounts();
    saveProgress();
  }
  card.addEventListener("click", toggleCard);
  grid.appendChild(card);
});

// Generation and sprite selection
var gen = +(storage("pokedex-gen") || 1);
if (!GENERATION_RANGES[gen]) gen = 1;
var spriteChoices = {};
try {
  spriteChoices =
    JSON.parse(storage("pokedex-spriteChoices") || storage("pokedex-vers") || "{}") || {};
} catch (e) {}
if (!spriteChoices[1]) spriteChoices[1] = storage("pokedex-ver") || "red-blue";
if (!spriteChoices[2]) spriteChoices[2] = "crystal";
var generationSelect = document.getElementById("gen"),
  spriteSelect = document.getElementById("ver");

function inCurrentGeneration(id) {
  var range = GENERATION_RANGES[gen];
  return id >= range[0] && id <= range[1];
}

function populateSpriteOptions() {
  spriteSelect.innerHTML = "";
  var installed = window.spriteIndex || {};
  var sets = SPRITE_SETS[gen].filter(function (option) {
    var ids = installed[option[0]] || [];
    return ids.some(inCurrentGeneration);
  });
  spriteSelect.disabled = !sets.length;
  if (!sets.length) sets.push(["", "Text only"]);
  sets.forEach(function (option) {
    var element = document.createElement("option");
    element.value = option[0];
    element.textContent = option[1];
    spriteSelect.appendChild(element);
  });
  var selectionAvailable = sets.some(function (option) {
    return option[0] === spriteChoices[gen];
  });
  if (!selectionAvailable) spriteChoices[gen] = sets[0][0];
  spriteSelect.value = spriteChoices[gen];
}

function updateSprites() {
  var folder = spriteChoices[gen];
  var ids = (window.spriteIndex || {})[folder] || [];
  var available = {};
  ids.forEach(function (id) {
    available[id] = true;
  });

  Array.prototype.forEach.call(grid.children, function (card) {
    var id = +card.dataset.id;
    if (!inCurrentGeneration(id)) return;

    var img = card.querySelector("img");
    img.hidden = !available[id];
    if (img.hidden) return;
    var src = "sprites/" + folder + "/" + id + ".png";
    if (img.getAttribute("src") !== src) img.src = src;
  });
}
generationSelect.value = gen;
populateSpriteOptions();
generationSelect.addEventListener("change", function () {
  gen = +this.value;
  document.getElementById("q").value = "";
  storage("pokedex-gen", String(gen));
  populateSpriteOptions();
  updateSprites();
  render();
  window.scrollTo(0, 0);
});
spriteSelect.addEventListener("change", function () {
  spriteChoices[gen] = this.value;
  storage("pokedex-spriteChoices", JSON.stringify(spriteChoices));
  updateSprites();
});
updateSprites();
if (legacyTracker) enableFastTaps();

function enableFastTaps() {
  var maxMovement = 20; // CSS pixels
  var maxDurationMs = 1500;
  // One entry per finger, so overlapping taps do not cancel each other.
  var taps = {};

  grid.addEventListener("touchstart", function (e) {
    // Forget any finger Safari never reported as lifted.
    if (e.touches.length === e.changedTouches.length) taps = {};
    Array.prototype.forEach.call(e.changedTouches, function (t) {
      var card = t.target;
      while (card && card !== grid && card.tagName !== "BUTTON") card = card.parentNode;
      if (card && card !== grid)
        taps[t.identifier] = {
          button: card,
          startX: t.clientX,
          startY: t.clientY,
          scroll: window.pageYOffset,
          time: Date.now()
        };
    });
  });
  function moved(t, tap) {
    return (
      Math.abs(t.clientX - tap.startX) > maxMovement ||
      Math.abs(t.clientY - tap.startY) > maxMovement ||
      Math.abs(window.pageYOffset - tap.scroll) > maxMovement
    );
  }
  grid.addEventListener("touchmove", function (e) {
    Array.prototype.forEach.call(e.changedTouches, function (t) {
      var tap = taps[t.identifier];
      if (tap && moved(t, tap)) delete taps[t.identifier];
    });
  });
  grid.addEventListener("touchcancel", function (e) {
    Array.prototype.forEach.call(e.changedTouches, function (t) {
      delete taps[t.identifier];
    });
  });
  grid.addEventListener(
    "touchend",
    function (e) {
      var cards = [];
      Array.prototype.forEach.call(e.changedTouches, function (t) {
        var tap = taps[t.identifier];
        delete taps[t.identifier];
        if (tap && !moved(t, tap) && Date.now() - tap.time < maxDurationMs) cards.push(tap.button);
      });
      if (!cards.length || !e.cancelable) return;
      // Suppress the delayed click before triggering our own, or the card toggles twice.
      e.preventDefault();
      if (e.defaultPrevented)
        cards.forEach(function (card) {
          card.click();
        });
    },
    false
  );
}

function render() {
  var query = document.getElementById("q").value.trim().toLowerCase();
  var numberQuery = query.replace("#", "");
  visibleCount = 0;
  caughtInGeneration = 0;
  Array.prototype.forEach.call(grid.children, function (card) {
    var id = +card.dataset.id,
      name = NAMES[id - 1].toLowerCase(),
      isCaught = !!caught[id];
    setClass(card, "caught", isCaught);
    if (!inCurrentGeneration(id)) {
      card.style.display = "none";
      return;
    }
    if (isCaught) caughtInGeneration++;
    var matches =
      (filter === "all" ||
        (filter === "caught" && isCaught) ||
        (filter === "missing" && !isCaught)) &&
      (!query || name.indexOf(query) > -1 || formatNumber(id).indexOf(numberQuery) > -1);
    card.style.display = matches ? "" : "none";
    if (matches) visibleCount++;
  });
  updateCounts();
}

function updateCounts() {
  var size = GENERATION_RANGES[gen][1] - GENERATION_RANGES[gen][0] + 1;
  document.getElementById("count").textContent = caughtInGeneration + " / " + size;
  document.getElementById("fill").style.width = (caughtInGeneration / size) * 100 + "%";
  document.getElementById("empty").style.display = visibleCount ? "none" : "block";
}
document.getElementById("q").addEventListener("input", render);
document.getElementById("seg").addEventListener("click", function (e) {
  var selectedFilter = e.target.dataset.f;
  if (!selectedFilter) return;
  filter = selectedFilter;
  Array.prototype.forEach.call(this.children, function (button) {
    setClass(button, "on", button.dataset.f === selectedFilter);
  });
  render();
});
document.getElementById("reset").addEventListener("click", function () {
  if (confirm("Clear all caught Pokémon in Gen " + gen + "?")) {
    for (var id = GENERATION_RANGES[gen][0]; id <= GENERATION_RANGES[gen][1]; id++)
      delete caught[id];
    saveProgress();
    render();
  }
});
render();
refreshProgress();
