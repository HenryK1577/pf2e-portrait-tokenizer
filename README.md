# PF2E Portrait Tokenizer 0.3.5

Target:
- Foundry VTT Version 14 build 364
- Pathfinder 2e 8.4.0

Features:
1. Adds "Create Token from Portrait" to character-sheet header controls.
2. Opens a crop window using the actor's full portrait.
3. Drag to reposition, zoom, set border width/color.
4. Exports a 512x512 transparent WebP into `Data/pf2e-portrait-tokenizer/tokens/`.
5. Updates the actor's prototype token and, optionally, placed tokens in the current scene.
6. Adds a "View Character Art" button to the Token HUD.

Installation:
Extract the `pf2e-portrait-tokenizer` folder into Foundry's `Data/modules/` folder, restart Foundry,
enable the module in your PF2E world, and open a player-character sheet.

First-test notes:
- PF2E 8.4.0 character sheets use Foundry's ApplicationV1 ActorSheet path; this build listens to the runtime getApplicationHeaderButtons hook and retains ApplicationV2 as a fallback.
- If the character-sheet control doesn't appear, check the browser console and report the sheet class name/error.
- If the HUD art button position is awkward, that is CSS-only and easy to adjust.

0.1.3: Character sheet button is injected via Foundry V14 renderApplicationV1, filtered to CharacterSheetPF2e.

0.1.4: Switched character-sheet integration to PF2E's renderCharacterSheetPF2e hook. Diagnostic button is intentionally bright magenta.

0.1.5:
- Keeps PF2E renderCharacterSheetPF2e integration and magenta diagnostic button.
- Reworked DialogV2 setup so event listeners are attached in DialogV2's render callback.
- Dialog opens before portrait loading.
- Added explicit click, dialog, image-load, and error diagnostics.

0.1.6:
- Robust DialogV2 DOM unwrapping for Foundry v14.
- Searches .window-content/.dialog-content and falls back to first canvas.
- Adds a console DOM probe if the canvas still cannot be found.

0.1.7:
- Fixes DialogV2 canvas sanitization by supplying content as a constructed HTMLElement.
- Uses DialogV2's ApplicationV2 window.content accessor for canvas/control lookup.
- Keeps render-time listener attachment and magenta PF2E sheet button.

0.1.8:
- Fixes Foundry V14 DialogV2 requirement that HTMLElement config.content have no attributes.
- The outer content element is now attribute-free; tokenizer styling lives on an inner wrapper.

0.1.9:
- Creates the upload directory one level at a time because Foundry does not recursively create nested folders.
- Treats a false upload result as a real error.

0.2.0:
- Generated token images now use a unique filename on every save to avoid Foundry/PIXI texture caching.
- Logs the prototype token texture before and after actor.update().
- Creation notification includes the final generated image path.

0.2.1:
- Replaced the diagnostic magenta character-sheet button with a compact, neutral PF2E-style control.
- No functional changes to token generation.

0.2.2:
- Moves Create Token out of the sheet body and into the existing PF2E window header.
- Inserts beside Prototype Token / Configure / Close, consuming no extra vertical sheet space.

0.3.0:
- Adds a visible "View Full Art" button to the Token HUD that appears when right-clicking a token.
- Uses Foundry's ImagePopout to show the actor's full portrait art.
- Includes both ApplicationV2 and legacy TokenHUD render hook support for robustness.

0.3.1:
- Reworks Token HUD integration specifically for Foundry V14.
- Uses app.actor/app.document rather than legacy object assumptions.
- Attaches View Full Art directly to the HUD root.
- Adds explicit renderTokenHUD diagnostics.

0.3.2:
- Moves View Full Art into the left-side Token HUD control stack when available.
- Uses an icon-only square button there to match native HUD controls.
- Falls back to a labeled button above the HUD instead of below it.

0.3.3:
- Uses Foundry V14's active canvas.hud.token instance for Token HUD integration.
- Adds a MutationObserver fallback so the art control is injected whenever the HUD appears.
- Uses Foundry's native control-icon markup in the left-side HUD stack.
- If no left stack can be found, displays an intentionally magenta diagnostic icon above the HUD.

0.3.4:
- Fixes a JavaScript syntax error accidentally introduced in 0.3.3 near showActorArt().

0.3.5:
- Adds the same Create Token header control to PF2E NPC sheets.
- Character and NPC sheets now share one token-button injection path.
- Token generation, prototype-token updating, and full-art Token HUD behavior are unchanged.
