import "./styles.css";

const route = window.location.pathname.replace(/\/+$/, "") || "/";
const landingRoot = document.querySelector("#landing-root");
const generatorMain = document.querySelector(".generator");

if (route === "/admin") {
  landingRoot.hidden = true;
  generatorMain.hidden = false;
  import("./admin.js")
    .then(() => import("./landing.js"))
    .then(({ initIsometric3DBackdrop, initCursorAnimations }) => {
      initIsometric3DBackdrop(generatorMain);
      initCursorAnimations(generatorMain);
    })
    .catch((error) => {
      console.error("Could not load the organizer dashboard.", error);
      generatorMain.textContent = "The organizer dashboard could not be loaded.";
    });
} else if (route === "/pass") {
  landingRoot.hidden = true;
  generatorMain.hidden = false;
  import("./landing.js")
    .then(({ initIsometric3DBackdrop, initCursorAnimations }) => {
      initIsometric3DBackdrop(generatorMain);
      initCursorAnimations(generatorMain);
    })
    .catch(() => {});
  const form = document.querySelector("#attendee-form");
  const preview = document.querySelector("#pass-preview");
  const message = document.querySelector("#form-message");
  const generateButton = form.querySelector('button[type="submit"]');
  const downloadButton = document.querySelector("#download-pass");
  const printButton = document.querySelector("#print-pass");
  const linkedinButton = document.querySelector("#linkedin-share");
  const newPassButton = document.querySelector("#new-pass");
  const photoInput = document.querySelector("#attendee-photo");
  const photoControls = document.querySelector("#photo-controls");
  const photoPreview = document.querySelector("#photo-preview");
  const photoX = document.querySelector("#photo-x");
  const photoY = document.querySelector("#photo-y");
  let photoUrl = "";
  let localPass = null;
  let currentAttendee = null;

  function buildLinkedInPostText() {
    return [
      `I’m pleased to share that I will be participating in From Classroom to Production, a community event on bridging the gap between learning and real-world cloud engineering.`,
      ``,
      `I look forward to learning from the community and understanding how cloud applications move from academic concepts to production.`,
      ``,
      `Date: Monday, 4 January 2027`,
      `Time: 10:00 AM – 3:00 PM IST`,
      `Venue: McDonald's, Kothrud Depot, Pune`,
      ``,
      `Organized by: AWS Student Builder Group`,
      `Community Partner: Cloud Native Chaos Pune`,
      `Venue Partner: McDonald's`,
      `Streaming Partner: XchangeHub`,
      ``,
      `#FromClassroomToProduction #AWSStudentBuilderGroup #CloudNativeChaosPune #CloudComputing #Serverless #Pune`,
    ].join("\n");
  }

  function showPass(svgMarkup = "") {
    const image = document.createElement("img");
    image.alt = "Your Cloudnativechaos event pass";
    if (svgMarkup) {
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    } else {
      image.src = `/api/me/pass.svg?v=${Date.now()}`;
    }
    preview.replaceChildren(image);
    downloadButton.disabled = false;
    printButton.disabled = false;
    linkedinButton.disabled = false;
    newPassButton.hidden = false;
    document.querySelector(".preview-section").hidden = false;
  }

  newPassButton.addEventListener("click", () => {
    form.reset();
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = "";
    photoControls.hidden = true;
    form.hidden = false;
    document.querySelector(".privacy-note").hidden = false;
    message.textContent = "";
    document.querySelector("#attendee-name").focus();
  });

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
      const contentType = response.headers.get("content-type") || "";
      if (response.status === 404 || !contentType.includes("application/json")) {
        const { generateBrowserPass } = await import("./pass-browser.js");
        const name = document.querySelector("#attendee-name").value.trim();
        const organization = document.querySelector("#attendee-organization").value.trim();
        localPass = await generateBrowserPass({
          name,
          organization,
          file: photoInput.files[0],
          photoX: photoX.value,
          photoY: photoY.value,
        });
        currentAttendee = { name, organization, registrationId: localPass.registrationId };
        form.hidden = true;
        document.querySelector(".privacy-note").hidden = true;
        message.textContent = `Pass ${localPass.registrationId} is ready for ${name}.`;
        showPass(localPass.svg);
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Registration could not be completed.");
      localPass = null;
      currentAttendee = result.attendee;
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

  downloadButton.addEventListener("click", async () => {
    if (localPass) {
      const { downloadSvgAsPng } = await import("./pass-browser.js");
      await downloadSvgAsPng(localPass.svg, `${localPass.registrationId}.png`);
      return;
    }
    window.location.assign("/api/me/pass.png?download=1");
  });
  printButton.addEventListener("click", () => window.print());
  linkedinButton.addEventListener("click", async () => {
    const postText = buildLinkedInPostText();
    const filename = `${currentAttendee?.registrationId || "cloudnativechaos-pass"}.png`;
    linkedinButton.disabled = true;
    try {
      await navigator.clipboard?.writeText(postText).catch(() => {});
      let pngBlob;
      if (localPass) {
        const { svgToPngBlob } = await import("./pass-browser.js");
        pngBlob = await svgToPngBlob(localPass.svg);
      } else {
        const res = await fetch("/api/me/pass.png");
        if (res.ok) pngBlob = await res.blob();
      }
      if (pngBlob) {
        const file = new File([pngBlob], filename, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text: postText, title: "Cloudnativechaos Event Pass" });
          message.textContent = "Shared your pass image and LinkedIn post description.";
          return;
        }
        const url = URL.createObjectURL(pngBlob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
      }
      message.textContent = "Pass PNG downloaded & LinkedIn description copied! Attach the downloaded PNG image in LinkedIn before posting.";
      const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(postText)}`;
      window.open(shareUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      if (error?.name !== "AbortError") {
        const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(postText)}`;
        window.open(shareUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      linkedinButton.disabled = false;
    }
  });

  fetch("/api/me")
    .then(async (response) => {
      const contentType = response.headers.get("content-type") || "";
      if (response.status === 404 || !contentType.includes("application/json")) return { attendee: null };
      if (!response.ok) throw new Error("Could not load your registration.");
      return response.json();
    })
    .then(({ attendee }) => {
      if (!attendee) {
        document.querySelector(".preview-section").hidden = true;
        return;
      }
      currentAttendee = attendee;
      form.hidden = true;
      document.querySelector(".privacy-note").hidden = true;
      message.textContent = `Welcome back, ${attendee.name}. Your saved pass is ready.`;
      showPass();
    })
    .catch(() => {
      message.textContent = "Registration status could not be loaded. Refresh to try again.";
    });
} else {
  generatorMain.hidden = true;
  import("./landing.js")
    .then(({ renderLandingPage }) => renderLandingPage(landingRoot))
    .catch((error) => {
      console.error("Could not load the event landing page.", error);
      landingRoot.textContent = "The event page could not be loaded.";
    });
}
