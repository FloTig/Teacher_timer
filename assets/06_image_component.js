/* Uploaded images stay in this tab. Blob URLs are released on replacement/removal. */
(function () {
    "use strict";
    const formats = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    const maxBytes = 10 * 1024 * 1024;
    window.ATCComponents.register("image", {
        label: "Afbeelding", addLabel: "+ Afbeelding toevoegen", removable: true,
        initial: { x: 5, y: 5, width: 46, height: 55 },
        data: () => ({ src: "", filename: "", alt: "", uploading: false, message: "" }),
        fields: [{ key: "alt", label: "Beschrijving van de afbeelding", tag: "input" }],
        create() {
            const node = document.createElement("article");
            node.className = "board-component component-image";
            const content = document.createElement("div");
            content.className = "image-content";
            const image = document.createElement("img");
            image.draggable = false;
            image.hidden = true;
            const placeholder = document.createElement("p");
            placeholder.className = "image-placeholder";
            placeholder.textContent = "Upload je afbeelding via het zijpaneel.";
            content.append(image, placeholder);
            node.append(content);
            return node;
        },
        update(node, data) {
            const image = node.querySelector("img");
            if (data.src && image.getAttribute("src") !== data.src) image.src = data.src;
            image.alt = data.alt || data.filename || "Afbeelding";
            image.hidden = !data.src;
            node.querySelector(".image-placeholder").hidden = Boolean(data.src);
        },
        renderInspector(item, inspector, changed) {
            const { data } = item;
            const input = document.createElement("input");
            input.type = "file";
            input.accept = formats.join(",");
            input.hidden = true;
            input.setAttribute("aria-label", "Afbeelding uploaden");
            const upload = document.createElement("button");
            upload.type = "button";
            upload.className = "button secondary image-upload";
            upload.dataset.componentAutofocus = "true";
            upload.addEventListener("click", () => input.click());
            const hint = document.createElement("p");
            hint.className = "upload-hint";
            hint.textContent = "PNG, JPG, WebP of GIF · maximaal 10 MB";
            const status = document.createElement("p");
            status.className = "upload-status";
            status.setAttribute("role", "status");
            status.setAttribute("aria-live", "polite");
            item.updateUploadStatus = () => {
                upload.textContent = data.src ? "Andere afbeelding uploaden" : "Afbeelding uploaden";
                status.textContent = data.uploading ? "Afbeelding laden…" : data.message || data.filename;
                status.classList.toggle("upload-error", Boolean(data.message));
            };
            item.updateUploadStatus();
            inspector.append(upload, input, hint, status);
            input.addEventListener("change", () => {
                const file = input.files[0];
                input.value = ""; // Allow selecting the same file again, including after an error.
                if (!file) return;
                const token = item.uploadToken = (item.uploadToken || 0) + 1;
                if (item.pendingSrc) URL.revokeObjectURL(item.pendingSrc);
                item.pendingSrc = null;
                data.uploading = false;
                data.message = "";
                if (!formats.includes(file.type)) {
                    data.message = "Kies een PNG-, JPG-, WebP- of GIF-afbeelding.";
                } else if (file.size > maxBytes) {
                    data.message = "Deze afbeelding is te groot. Kies een bestand van maximaal 10 MB.";
                }
                if (data.message) { item.updateUploadStatus(); return; }
                const src = URL.createObjectURL(file);
                item.pendingSrc = src;
                data.uploading = true;
                item.updateUploadStatus();
                const preview = new Image();
                const finish = valid => {
                    if (item.disposed || token !== item.uploadToken) {
                        URL.revokeObjectURL(src);
                        return;
                    }
                    item.pendingSrc = null;
                    data.uploading = false;
                    if (valid) {
                        const previous = data.src;
                        data.src = src;
                        data.filename = file.name;
                        changed();
                        if (previous) URL.revokeObjectURL(previous);
                    } else {
                        URL.revokeObjectURL(src);
                        data.message = "Deze afbeelding kon niet worden geopend. Kies een ander bestand.";
                    }
                    item.updateUploadStatus();
                };
                preview.onload = () => finish(true);
                preview.onerror = () => finish(false);
                preview.src = src;
            });
        },
        dispose(item) {
            item.disposed = true;
            if (item.data.src) URL.revokeObjectURL(item.data.src);
            if (item.pendingSrc) URL.revokeObjectURL(item.pendingSrc);
            item.updateUploadStatus = null;
        },
    });
})();
