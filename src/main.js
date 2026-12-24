import "./styles.css";

if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
  import("./admin.js").catch((error) => {
    console.error("Could not load the organizer dashboard.", error);
    document.querySelector(".generator").textContent = "The organizer dashboard could not be loaded.";
  });
} else {
  const form = document.querySelector("#attendee-form");
  const preview = document.querySelector("#pass-preview");
  const message = document.querySelector("#form-message");
  const generateButton = form.querySelector('button[type="submit"]');
  const downloadButton = document.querySelector("#download-pass");
  const printButton = document.querySelector("#print-pass");
  const photoInput = document.querySelector("#attendee-photo");
  const photoControls = document.querySelector("#photo-controls");
  const photoPreview = document.querySelector("#photo-preview");
  const photoX = document.querySelector("#photo-x");
  const photoY = document.querySelector("#photo-y");
  let photoUrl = "";

  function showPass() {
    const image = document.createElement("img");
    image.alt = "Your Cloudnativechaos event pass";
    image.src = `/api/me/pass.svg?v=${Date.now()}`;
    preview.replaceChildren(image);
    downloadButton.disabled = false;
    printButton.disabled = false;
    document.querySelector(".preview-section").hidden = false;
  }

  function updatePhotoPosition() {
    photoPreview.style.objectPosition = `${photoX.value}% ${photoY.value}%`;
  }

  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = "";
    photoControls.hidden = true;
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      photoInput.value = "";
      message.textContent = "Choose a JPG, PNG, or WebP photo no larger than 5 MB.";
      return;
    }
    photoUrl = URL.createObjectURL(file);
    photoPreview.src = photoUrl;
    photoControls.hidden = false;
    updatePhotoPosition();
    message.textContent = "";
  });
  photoX.addEventListener("input", updatePhotoPosition);
  photoY.addEventListener("input", updatePhotoPosition);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    if (!form.reportValidity()) return;
    generateButton.disabled = true;
    generateButton.textContent = "Saving your registration…";
    try {
      const response = await fetch("/api/register", { method: "POST", body: new FormData(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Registration could not be completed.");
      form.hidden = true;
      document.querySelector(".privacy-note").hidden = true;
      message.textContent = `You're registered, ${result.attendee.name}. Pass ${result.attendee.registrationId} is ready.`;
      showPass();
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : "Registration could not be completed.";
    } finally {
      generateButton.disabled = false;
      generateButton.innerHTML = 'Register &amp; get your pass <span aria-hidden="true">↗</span>';
    }
  });

  downloadButton.addEventListener("click", () => {
    window.location.assign("/api/me/pass.png?download=1");
  });
  printButton.addEventListener("click", () => window.print());

  fetch("/api/me")
    .then(async (response) => {
      if (!response.ok) throw new Error("Could not load your registration.");
      return response.json();
    })
    .then(({ attendee }) => {
      if (!attendee) {
        document.querySelector(".preview-section").hidden = true;
        return;
      }
      form.hidden = true;
      document.querySelector(".privacy-note").hidden = true;
      message.textContent = `Welcome back, ${attendee.name}. Your saved pass is ready.`;
      showPass();
    })
    .catch(() => {
      message.textContent = "Registration status could not be loaded. Refresh to try again.";
    });
}
