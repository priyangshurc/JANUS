# Troubleshooting

- **Nothing happens after opening HTML.** Use `START_JANUS.bat` or the native app. Browser workers require an origin. See [launch notes](LAUNCH.md).
- **An old world is missing.** Open the globe, then **Time capsules**. Verify the same browser, port and profile. Browser mode and desktop mode keep independent storage. Exchange a saved JSON file via **Import World DNA**.
- **No new timeline appears.** Select a valid name and a day between zero and the current date. At six open universes, save first, then delete an unneeded leaf from Multiverse. A parent cannot be deleted before its children.
- **A policy seems unchanged.** Advance at least one day. For a scheduled policy, view **God mode** to see when it becomes effective. Align dates before comparing endpoints.
- **Sluggish view.** Switch to Low graphics, disable motion and pause the clock. Check the renderer in Settings. A Canvas 2D fallback indicates that WebGL 2 is unavailable. Headless software renderers can be much slower.
- **Local model unavailable.** Supported command templates work offline. Translation is optional. Check the local service, available model and origin restrictions. Do not open the model port to the network.
- **Local storage full.** Export World DNA, verify the download and remove unneeded checkpoints from the same profile. The desktop download folder is `UserData/Exports` beside the executable.
- **Incompatible scenario.** Use an unmodified export for `janus/1`. An invalid import keeps the existing world in place.
- **PowerShell rejects a script.** Use the BAT files or equivalent Node commands in the launch notes. No execution policy change is needed.
