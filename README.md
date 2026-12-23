# Pokédex Tracker

A self-hosted checklist for the 649 Pokémon introduced in Generations I–V.
Pick a generation, then tap a card to mark a catch or undo it. Search by
name or number, filter by **Need** or **Have**, and switch between light,
dark and automatic themes. **Reset** clears only the selected generation.

The tracker works without images. It includes a lightweight layout and
direct touch handling for older browsers. Feature checks select a layout
with prefixed flexbox and explicit colors for Safari on iOS 8.4.1. Use
the Theme menu to choose Dark on older devices without system dark mode.
The fallback has been tested in simulation and awaits device confirmation.

## Updating an existing installation

Wait for sync, close tracker tabs and stop the server. Back up
`data/progress.json`. Update the complete `app/public` code and Python
files together. Keep your local sprites, save folder and Compose settings.
Restart the server, then reload Safari or reopen the Home Screen app.

## Source layout

- `app/public/index.html` contains the controls and early theme detection.
- `tracker.css` defines the layout, themes and older WebKit fallbacks.
- `catalog.js` lists species, generation ranges and sprite options.
- `progress.js` handles browser storage, queued saves and server refreshes.
- `tracker.js` renders the checklist and handles taps, search and filters.
- `app/server.py` serves the files, indexes sprites and saves progress.
- `app/import_sprites.py` imports optional local artwork.

Keep the browser scripts compatible with ES5. They run directly without a build step.

## Start on Windows

1. Extract the repository ZIP into a permanent folder or clone the repository.
2. Start Docker Desktop with Linux containers. The first run downloads Python.
3. Run **Start-Pokedex.bat** to open [the tracker](http://localhost:8004).
4. On a phone or tablet connected to the same home network, use the address
   printed by the launcher. In iPad Safari, choose **Share → Add to Home Screen**.

Keep the host awake and Docker running. Use **Stop-Pokedex.bat** to stop.
On other platforms, run `docker compose up -d` and `docker compose stop`
from the repository folder.

## Optional local artwork

If you already have a tracker installation, copy its `app/public/sprites`
folder into the same location here before starting. No conversion is needed.

For compatible [Veekun main sprite packs](https://veekun.com/dex/downloads)
you have permission to use, create an `imports` folder beside `compose.yaml`,
place the generation .tar.gz files there and run **Import-Sprites.bat**.
The importer replaces matching numbered front images. It skips alternate
frames and back sprites. Reload the page after the server restarts.

With Python 3.12 you can instead run `python app/import_sprites.py` from
the project folder, then `docker compose restart tracker`. Only sets with
images for the selected generation appear. Missing images leave text cards.

## Saves and privacy

Everyone who can reach the server shares one editable checklist without
a password. Use a trusted home network and keep port 8004 off the public
internet. Wait for sync and refresh before switching devices. Simultaneous
edits from separate devices can overwrite each other.

To move an existing installation, wait for sync, stop the old tracker,
and back up `data/progress.json`. Copy it to the same location here before
starting the new copy. Keep your backup until the counts match.
Git ignores saves, imports, screenshots and local sprites.

## License

The tracker code is licensed under [GPL-3.0-only](LICENSE). This unofficial
fan project is unaffiliated with Nintendo, Game Freak and The Pokémon Company.
Third-party names, trademarks and artwork belong to their respective owners.
No game artwork is distributed with the code.

## Revision history

[Browse all 11 earlier source snapshots](https://github.com/amorathecat1/Pokedex-Tracker/tree/history) from the original Ruby tracker through the reviewed rapid-tap update. The current edition adds optional local sprite imports and text-only mode.
