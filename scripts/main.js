const MODULE_ID = "pf2e-portrait-tokenizer";
const TOKEN_SIZE = 512;
const OUTPUT_DIR = "pf2e-portrait-tokenizer/tokens";

Hooks.once("init", () => {
  console.log(`${MODULE_ID} | Initializing`);
});

Hooks.once("ready", () => {
  console.log(
    `${MODULE_ID} | Ready on Foundry ${game.version}, ${game.system.id} ${game.system.version}`
  );

  if (game.system.id !== "pf2e") {
    ui.notifications.warn("PF2E Portrait Tokenizer is intended for the PF2E system.");
  }
});

/**
 * PF2E-specific actor sheet hooks.
 *
 * PF2E exposes separate render hooks for character and NPC sheets. Both use
 * the same module workflow, so route them through one shared header injector.
 */
Hooks.on("renderCharacterSheetPF2e", (app, html) => {
  injectPf2eSheetTokenButton(app, html);
});

Hooks.on("renderNPCSheetPF2e", (app, html) => {
  injectPf2eSheetTokenButton(app, html);
});

function injectPf2eSheetTokenButton(app, html) {
  const actor = app.actor ?? app.object ?? app.document;
  if (!(actor instanceof Actor)) return;
  if (!["character", "npc"].includes(actor.type)) return;
  if (!actor.isOwner) return;

  const sheetContent = html?.[0] ?? html;
  const appElement = app.element?.[0] ?? app.element;
  const windowRoot =
    appElement instanceof HTMLElement
      ? appElement
      : sheetContent instanceof HTMLElement
        ? sheetContent.closest(".window-app")
        : null;

  if (!(windowRoot instanceof HTMLElement)) {
    console.warn(`${MODULE_ID} | Could not locate PF2E ${actor.type} sheet window root`);
    return;
  }

  if (windowRoot.querySelector(`.${MODULE_ID}-header-button`)) return;

  const header = windowRoot.querySelector(".window-header");
  if (!header) {
    console.warn(`${MODULE_ID} | Could not locate PF2E ${actor.type} sheet window header`);
    return;
  }

  const button = document.createElement("a");
  button.className = `header-button ${MODULE_ID}-header-button`;
  button.setAttribute("role", "button");
  button.setAttribute("tabindex", "0");
  button.dataset.tooltip = "Create Token from Portrait";
  button.innerHTML = `
    <i class="fa-solid fa-crop-simple"></i>
    Create Token
  `;

  const activate = (event) => {
    event.preventDefault();
    event.stopPropagation();

    console.log(`${MODULE_ID} | Tokenizer button clicked for ${actor.name} (${actor.type})`);

    void openTokenizer(actor).catch((error) => {
      console.error(`${MODULE_ID} | openTokenizer failed`, error);
      ui.notifications.error(`PF2E Portrait Tokenizer failed: ${error?.message ?? error}`);
    });
  };

  button.addEventListener("click", activate);
  button.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") activate(event);
  });

  // Put our control with PF2E's existing header actions, immediately before
  // Configure when available, otherwise before Close.
  const configure =
    header.querySelector(".header-button.configure-creature") ??
    header.querySelector(".configure-creature");
  const close =
    header.querySelector(".header-button.close") ??
    header.querySelector(".close");

  const insertionPoint = configure ?? close;
  if (insertionPoint) {
    header.insertBefore(button, insertionPoint);
  } else {
    header.append(button);
  }

  console.log(`${MODULE_ID} | Added Create Token control to PF2E ${actor.type} sheet header`);
}


/**
 * Install robust Token HUD art controls.
 *
 * Foundry V14 exposes the active TokenHUD at canvas.hud.token. We use the
 * normal renderTokenHUD hook when available and a MutationObserver fallback
 * so PF2E/Foundry markup timing cannot silently prevent the control appearing.
 */
Hooks.once("ready", () => {
  installTokenHudObserver();
});

Hooks.on("renderTokenHUD", () => {
  console.log(`${MODULE_ID} | renderTokenHUD fired`);
  queueMicrotask(() => injectActiveTokenHudArtButton());
});

function installTokenHudObserver() {
  const hudContainer = document.querySelector("#hud") ?? document.body;

  const observer = new MutationObserver(() => {
    const hud = getActiveTokenHud();
    if (!hud?.rendered) return;
    injectActiveTokenHudArtButton();
  });

  observer.observe(hudContainer, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style"]
  });

  console.log(`${MODULE_ID} | Token HUD observer installed`);
}

function getActiveTokenHud() {
  return globalThis.canvas?.hud?.token ?? null;
}

function injectActiveTokenHudArtButton() {
  const hud = getActiveTokenHud();
  if (!hud?.rendered) return;

  const actor = hud.actor ?? hud.document?.actor;
  if (!actor?.img) return;

  const rootCandidates = [
    hud.element,
    hud.element?.[0],
    document.querySelector("#token-hud"),
    document.querySelector(".token-hud")
  ];

  const root = rootCandidates.find((candidate) => candidate instanceof HTMLElement);
  if (!root) {
    console.warn(`${MODULE_ID} | Active TokenHUD found, but no HUD DOM root was found`);
    return;
  }

  if (root.querySelector(`.${MODULE_ID}-view-art`)) return;

  // Foundry's Token HUD side controls are represented by control-icon elements.
  // Use the same structural pattern instead of inserting a generic button.
  const control = document.createElement("div");
  control.className = `control-icon ${MODULE_ID}-view-art`;
  control.dataset.tooltip = "View Full Character Art";
  control.dataset.tooltipDirection = "LEFT";
  control.setAttribute("role", "button");
  control.setAttribute("tabindex", "0");
  control.setAttribute("aria-label", "View Full Character Art");
  control.innerHTML = '<i class="fa-solid fa-image"></i>';

  const activate = (event) => {
    event.preventDefault();
    event.stopPropagation();
    console.log(`${MODULE_ID} | Opening full art for ${actor.name}: ${actor.img}`);

    try {
      showActorArt(actor);
    } catch (error) {
      console.error(`${MODULE_ID} | Failed to open full art`, error);
      ui.notifications.error(`Could not open full character art: ${error?.message ?? error}`);
    }
  };

  control.addEventListener("click", activate);
  control.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") activate(event);
  });

  // Try every common V14/legacy left-column form. If none is found, create a
  // visible fallback control above the HUD.
  const leftControls =
    root.querySelector(".col.left") ??
    root.querySelector(".left.col") ??
    root.querySelector(".left");

  if (leftControls) {
    leftControls.append(control);
    control.classList.add(`${MODULE_ID}-view-art-side`);
    console.log(`${MODULE_ID} | View Full Art added to Token HUD left controls`);
  } else {
    control.classList.add(`${MODULE_ID}-view-art-fallback`);
    root.append(control);
    console.warn(`${MODULE_ID} | Token HUD left controls not found; using visible fallback`);
  }
}


function showActorArt(actor) {
  const ImagePopout = foundry.applications.apps.ImagePopout;
  const popout = new ImagePopout({
    src: actor.img,
    uuid: actor.uuid,
    window: { title: actor.name }
  });
  popout.render(true);
}

async function openTokenizer(actor) {
  console.log(`${MODULE_ID} | openTokenizer starting`, {
    actor: actor.name,
    img: actor.img
  });

  if (!actor.img) {
    ui.notifications.warn("This character does not have portrait art.");
    return;
  }

  const state = {
    image: null,
    baseScale: 1,
    zoom: 1,
    x: 0,
    y: 0,
    borderWidth: 16,
    borderColor: "#d6b35a",
    updatePlaced: true
  };

  // Construct a trusted HTMLElement. DialogV2 sanitizes raw HTML strings,
  // which can strip richer elements such as <canvas>.
  const content = document.createElement("div");
  content.innerHTML = `
  <div class="${MODULE_ID}-dialog">
    <div class="${MODULE_ID}-workspace">
    <canvas width="${TOKEN_SIZE}" height="${TOKEN_SIZE}"
            class="${MODULE_ID}-canvas"
            aria-label="Token crop preview"></canvas>
    <p class="hint ${MODULE_ID}-status">Loading portrait...</p>
  </div>

  <div class="${MODULE_ID}-controls">
    <label>
      <span>Zoom</span>
      <input name="zoom" type="range" min="1" max="4" step="0.01" value="1">
    </label>

    <label>
      <span>Border width</span>
      <input name="borderWidth" type="range" min="0" max="48" step="1" value="16">
    </label>

    <label>
      <span>Border color</span>
      <input name="borderColor" type="color" value="#d6b35a">
    </label>

    <label class="${MODULE_ID}-checkbox">
      <input name="updatePlaced" type="checkbox" checked>
      <span>Update placed tokens for this actor</span>
    </label>
    </div>
  </div>
  `;

  const DialogV2 = foundry.applications.api.DialogV2;
  console.log(`${MODULE_ID} | Creating DialogV2`);

  await DialogV2.wait({
    window: {
      title: `Create Token — ${actor.name}`,
      resizable: true
    },
    content,
    modal: true,

    render: (_event, dialog) => {
      console.log(`${MODULE_ID} | DialogV2 rendered`);

      const root = dialog.window?.content ?? dialog.element;
      const canvasEl =
        root?.querySelector?.(`canvas.${MODULE_ID}-canvas`) ??
        root?.querySelector?.("canvas");
      const status =
        root?.querySelector?.(`.${MODULE_ID}-status`) ??
        root?.querySelector?.(".hint");
      const ctx = canvasEl?.getContext?.("2d");

      console.log(`${MODULE_ID} | Dialog content probe`, {
        content: root,
        canvasFound: Boolean(canvasEl)
      });

      if (!canvasEl || !ctx) {
        console.error(`${MODULE_ID} | Could not find tokenizer canvas in rendered dialog`, {
          contentHTML: root?.innerHTML
        });
        if (status) status.textContent = "ERROR: Token canvas not found.";
        return;
      }

      let dragging = false;
      let dragStart = null;

      const draw = () => {
        if (!state.image) return;
        drawTokenPreview(ctx, state);
      };

      root.querySelector('[name="zoom"]')?.addEventListener("input", (event) => {
        state.zoom = Number(event.target.value);
        draw();
      });

      root.querySelector('[name="borderWidth"]')?.addEventListener("input", (event) => {
        state.borderWidth = Number(event.target.value);
        draw();
      });

      root.querySelector('[name="borderColor"]')?.addEventListener("input", (event) => {
        state.borderColor = event.target.value;
        draw();
      });

      root.querySelector('[name="updatePlaced"]')?.addEventListener("change", (event) => {
        state.updatePlaced = event.target.checked;
      });

      canvasEl.addEventListener("pointerdown", (event) => {
        dragging = true;
        canvasEl.setPointerCapture(event.pointerId);
        dragStart = {
          clientX: event.clientX,
          clientY: event.clientY,
          x: state.x,
          y: state.y
        };
      });

      canvasEl.addEventListener("pointermove", (event) => {
        if (!dragging || !dragStart) return;

        const rect = canvasEl.getBoundingClientRect();
        const scaleX = TOKEN_SIZE / rect.width;
        const scaleY = TOKEN_SIZE / rect.height;

        state.x = dragStart.x + (event.clientX - dragStart.clientX) * scaleX;
        state.y = dragStart.y + (event.clientY - dragStart.clientY) * scaleY;
        draw();
      });

      const endDrag = () => {
        dragging = false;
        dragStart = null;
      };

      canvasEl.addEventListener("pointerup", endDrag);
      canvasEl.addEventListener("pointercancel", endDrag);

      // Load after the dialog is already visible. This prevents a bad image
      // path from stopping the dialog from opening.
      void loadImage(actor.img).then((image) => {
        state.image = image;
        state.baseScale = Math.max(
          TOKEN_SIZE / image.naturalWidth,
          TOKEN_SIZE / image.naturalHeight
        );

        if (status) {
          status.textContent = "Drag the portrait to position it inside the token.";
        }

        draw();
        console.log(`${MODULE_ID} | Portrait loaded`, {
          width: image.naturalWidth,
          height: image.naturalHeight
        });
      }).catch((error) => {
        console.error(`${MODULE_ID} | Could not load portrait`, error);
        if (status) {
          status.textContent = `ERROR loading portrait: ${actor.img}`;
        }
        ui.notifications.error("Tokenizer opened, but the portrait image could not be loaded.");
      });
    },

    buttons: [
      {
        action: "cancel",
        label: "Cancel",
        icon: "fa-solid fa-xmark"
      },
      {
        action: "save",
        label: "Create Token",
        icon: "fa-solid fa-check",
        default: true,
        callback: async (_event, _button, dialog) => {
          if (!state.image) {
            ui.notifications.warn("The portrait has not loaded yet.");
            return false;
          }

          const root = dialog.window?.content ?? dialog.element;
          const canvasEl =
            root?.querySelector?.(`canvas.${MODULE_ID}-canvas`) ??
            root?.querySelector?.("canvas");

          if (!canvasEl) {
            throw new Error("Tokenizer canvas was not found.");
          }

          await saveToken(actor, canvasEl, state.updatePlaced);
          return "save";
        }
      }
    ],
    rejectClose: false
  });
}

function drawTokenPreview(ctx, state) {
  const { image, baseScale, zoom, x, y, borderWidth, borderColor } = state;
  const size = TOKEN_SIZE;

  ctx.clearRect(0, 0, size, size);

  const scale = baseScale * zoom;
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;

  const dx = (size - w) / 2 + x;
  const dy = (size - h) / 2 + y;

  // Clip portrait to a circle.
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, dx, dy, w, h);
  ctx.restore();

  // Draw border inside the image bounds so it is never clipped.
  if (borderWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      size / 2,
      size / 2,
      size / 2 - borderWidth / 2 - 2,
      0,
      Math.PI * 2
    );
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    ctx.stroke();
    ctx.restore();
  }
}

async function saveToken(actor, previewCanvas, updatePlaced) {
  ui.notifications.info(`Creating token for ${actor.name}...`);

  const blob = await new Promise((resolve, reject) => {
    previewCanvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error("Canvas export failed")),
      "image/webp",
      0.92
    );
  });

  const safeName = slugify(actor.name || "character");
  // Use a unique filename on every save. Foundry/PIXI caches textures by URL,
  // so overwriting the same URL can continue displaying an older crop.
  const filename = `${safeName}-${actor.id}-${Date.now()}.webp`;
  const file = new File([blob], filename, { type: "image/webp" });

  let upload;
  try {
    // Put generated files in the normal Foundry data source.
    // createDirectory throws if the directory already exists, so ignore that case.
    // Foundry does not recursively create nested directories.
    // Create each level separately.
    const directories = [
      "pf2e-portrait-tokenizer",
      OUTPUT_DIR
    ];

    for (const directory of directories) {
      try {
        await foundry.applications.apps.FilePicker.createDirectory("data", directory);
        console.log(`${MODULE_ID} | Created directory: ${directory}`);
      } catch (error) {
        // createDirectory throws when the folder already exists; that's fine.
        console.debug(`${MODULE_ID} | Directory already exists or could not be created: ${directory}`, error);
      }
    }

    upload = await foundry.applications.apps.FilePicker.upload(
      "data",
      OUTPUT_DIR,
      file,
      {},
      { notify: false }
    );

    if (!upload) {
      throw new Error(`Foundry refused or failed the upload to ${OUTPUT_DIR}`);
    }
  } catch (error) {
    console.error(`${MODULE_ID} | Upload failed`, error);
    ui.notifications.error(
      "Token image upload failed. Check your Foundry file-upload permissions."
    );
    throw error;
  }

  const path = upload?.path;
  if (!path) {
    console.error(`${MODULE_ID} | Unexpected upload response`, upload);
    throw new Error("Foundry did not return a path for the uploaded token image.");
  }

  console.log(`${MODULE_ID} | Updating prototype token`, {
    actor: actor.name,
    previous: actor.prototypeToken?.texture?.src,
    generated: path
  });

  await actor.update({
    "prototypeToken.texture.src": path
  });

  console.log(`${MODULE_ID} | Prototype token updated`, {
    actor: actor.name,
    current: actor.prototypeToken?.texture?.src,
    source: actor._source?.prototypeToken?.texture?.src
  });

  if (updatePlaced && globalThis.canvas?.scene) {
    const updates = globalThis.canvas.scene.tokens
      .filter(token => token.actorId === actor.id)
      .map(token => ({
        _id: token.id,
        "texture.src": path
      }));

    if (updates.length) {
      await globalThis.canvas.scene.updateEmbeddedDocuments("Token", updates);
    }
  }

  ui.notifications.info(`Token created for ${actor.name}: ${path}`);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "character";
}
