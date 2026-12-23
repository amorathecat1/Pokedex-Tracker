// Keep the original storage key so upgrades retain catches from older versions.
var progressKey = "pokedex-gen1-caught",
  caught = {};

try {
  caught = JSON.parse(localStorage.getItem(progressKey) || "{}") || {};
} catch (e) {
  caught = {};
}

function setSync(ok) {
  var statusLabel = document.getElementById("sync");
  statusLabel.textContent = ok
    ? "Synced to your PC"
    : "PC not reachable \u2013 saved on this device only";
  if (ok) statusLabel.classList.remove("offline");
  else statusLabel.classList.add("offline");
}

function storage(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) {}
  return null;
}
// Allow one write at a time. Taps during a write share the next snapshot.
var writeInFlight = false,
  saveQueued = false,
  revision = 0,
  latestRead = 0,
  saveTimer = null;

function saveProgress() {
  revision++;
  saveQueued = true;
  storage(progressKey, JSON.stringify(caught));
  storage("pokedex-dirty", "1");
  document.getElementById("sync").textContent = "Saving...";
  // Wait for a pause in tapping before contacting the PC.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushProgress, 600);
}
// iOS 9 lacks fetch. A null body means read, otherwise write the snapshot.

function requestWithXHR(body, callback) {
  var xhr = new XMLHttpRequest(),
    finished = false;
  function finish(ok, value) {
    if (!finished) {
      finished = true;
      callback(ok, value);
    }
  }
  xhr.open(body === null ? "GET" : "POST", "api/caught", true);
  xhr.timeout = 15000;
  if (body !== null) xhr.setRequestHeader("Content-Type", "application/json");
  xhr.onerror =
    xhr.ontimeout =
    xhr.onabort =
      function () {
        finish(false);
      };
  xhr.onload = function () {
    if (xhr.status < 200 || xhr.status >= 300) return finish(false);
    var value;
    if (body === null) {
      try {
        value = JSON.parse(xhr.responseText);
      } catch (e) {
        return finish(false);
      }
    }
    finish(true, value);
  };
  xhr.send(body);
}

function flushProgress() {
  if (writeInFlight || !saveQueued) return;
  writeInFlight = true;
  saveQueued = false;
  document.getElementById("sync").textContent = "Saving...";
  function done(ok) {
    writeInFlight = false;
    if (saveQueued) {
      flushProgress();
      return;
    }
    if (ok) {
      storage("pokedex-dirty", "0");
      storage("pokedex-synced", "1");
    }
    setSync(ok);
  }
  if (legacyTracker) return requestWithXHR(JSON.stringify(caught), done);
  fetch("api/caught", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(caught)
  }).then(
    function (response) {
      done(response.ok);
    },
    function () {
      done(false);
    }
  );
}

function refreshProgress() {
  if (writeInFlight || saveQueued) return;
  var initialRevision = revision,
    request = ++latestRead;
  function isCurrentRead() {
    return initialRevision === revision && request === latestRead;
  }
  function handleReadFailure() {
    if (isCurrentRead()) setSync(false);
  }
  function applyProgress(serverProgress) {
    // A late response must never overwrite newer taps or a newer refresh.
    if (!isCurrentRead()) return;
    var dirty = storage("pokedex-dirty") === "1",
      synced = storage("pokedex-synced") === "1";
    var serverEmpty = Object.keys(serverProgress).length === 0,
      hasLocalCatches = Object.keys(caught).length > 0;
    if (dirty || (!synced && serverEmpty && hasLocalCatches)) {
      saveProgress();
      return;
    }
    caught = serverProgress;
    storage(progressKey, JSON.stringify(caught));
    storage("pokedex-synced", "1");
    setSync(true);
    render();
  }
  if (legacyTracker)
    return requestWithXHR(null, function (ok, serverProgress) {
      if (ok && serverProgress) applyProgress(serverProgress);
      else handleReadFailure();
    });
  fetch("api/caught", { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw Error();
      return response.json();
    })
    .then(applyProgress)
    .catch(handleReadFailure);
}
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) refreshProgress();
});
