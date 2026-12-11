
"use strict";

const STORAGE_KEY = "itsASnapSession";

const FILTERS = {
  original: "none",
  vivid: "saturate(1.55) contrast(1.08)",
  vividWarm: "saturate(1.5) contrast(1.05) sepia(0.12)",
  vividCool: "saturate(1.45) contrast(1.08) hue-rotate(8deg)",
  dramatic: "contrast(1.45) saturate(0.85) brightness(0.92)",
  dramaticWarm: "contrast(1.35) saturate(1.05) sepia(0.2)",
  dramaticCool: "contrast(1.4) saturate(0.9) hue-rotate(12deg)",
  mono: "grayscale(1)",
  silvertone: "grayscale(1) contrast(0.9) brightness(1.12)",
  noir: "grayscale(1) contrast(1.55) brightness(0.85)",
  vintage: "sepia(0.38) contrast(1.08) saturate(0.85)",
  warm: "sepia(0.22) saturate(1.25) brightness(1.05)",
  cool: "saturate(0.9) hue-rotate(12deg) brightness(1.03)",
  blush: "sepia(0.13) saturate(1.25) hue-rotate(330deg) brightness(1.04)",
  fade: "contrast(0.82) brightness(1.12) saturate(0.72)",
  bright: "brightness(1.15) contrast(1.04) saturate(1.1)",
  matte: "contrast(0.88) brightness(1.06) saturate(0.8)",
  chrome: "contrast(1.22) saturate(0.82) brightness(1.04)",
  instant: "sepia(0.18) contrast(1.12) saturate(1.15)"
};

const PREVIEW_IMAGES = {
  vintage: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=500&q=80"
};

const THEMES = {
  vintage: {
    title: "VINTAGE + COOL",
    quote: "Collect moments, not things.",
    bg: "#d9d5ca",
    paper: "#f1eee6",
    ink: "#34383b",
    accent: "#687b82",
    line: "#9aa3a1",
    symbol: "✧"
  }
};

let cameraStream = null;
let countdownTimer = null;
let countdownTimeout = null;
let currentReviewData = null;
let isCapturing = false;

/* =====================================
   GENERAL HELPERS
===================================== */

function getSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("Unable to read photobooth session:", error);
    return null;
  }
}

function saveSession(session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return true;
  } catch (error) {
    console.error("Unable to save photobooth session:", error);
    alert("Your browser storage is full. Please remove some photos or use fewer photos, then try again.");
    return false;
  }
}

function pageName() {
  const path = window.location.pathname;
  const lastPart = path.split("/").filter(Boolean).pop();

  if (!lastPart || !lastPart.toLowerCase().endsWith(".html")) {
    return "index.html";
  }

  return lastPart.toLowerCase();
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value + "T00:00:00");

  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric"
  });
}

function todayLocalISO() {
  const now = new Date();

  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

/* =====================================
   SETUP PAGE
===================================== */

function initSetupPage() {
  const form = document.getElementById("setupForm");
  if (!form) return;

  const dateInput = document.getElementById("photoDate");
  const countInput = document.getElementById("photoCount");
  const layoutCards = [...document.querySelectorAll(".layout-option")];

  const preview = document.getElementById("themePreview");
  const previewStage = document.querySelector(".preview-stage");
  const previewTitle = document.getElementById("previewTitle");
  const previewThemeName = document.getElementById("previewThemeName");
  const previewLayoutName = document.getElementById("previewLayoutName");
  const previewPhotos = document.getElementById("previewPhotos");
  const previewEdition = document.getElementById("previewEdition");

  if (dateInput && !dateInput.value) {
    dateInput.value = todayLocalISO();
  }

  const selectedTheme = "vintage";
  let selectedLayout = "classic";

  const initiallySelected = layoutCards.find(card =>
    card.classList.contains("selected")
  );

  if (initiallySelected) {
    selectedLayout = initiallySelected.dataset.layout || "classic";
  }

  function fitPreviewFrame() {
    if (!preview || !previewStage) return;

    preview.style.transform = "none";

    requestAnimationFrame(() => {
      const inner = preview.querySelector(".mini-strip-inner");

      const frameWidth = preview.offsetWidth;
      const frameHeight = Math.max(
        preview.scrollHeight,
        inner?.scrollHeight || 0,
        preview.offsetHeight
      );

      const stageWidth = previewStage.clientWidth;
      const stageHeight = previewStage.clientHeight;

      if (!frameWidth || !frameHeight || !stageWidth || !stageHeight) {
        return;
      }

      const availableWidth = stageWidth - 24;
      const availableHeight = stageHeight - 20;

      const scale = Math.min(
        1,
        availableWidth / frameWidth,
        availableHeight / frameHeight
      );

      preview.style.transformOrigin = "center center";
      preview.style.transform = `scale(${scale})`;
    });
  }

  function updatePreview() {
    const count = Number(countInput?.value || 2);
    const theme = THEMES.vintage;

    if (preview) {
      preview.dataset.theme = selectedTheme;
      preview.dataset.layout = selectedLayout;
      preview.dataset.count = String(count);
    }

    if (previewTitle) {
      previewTitle.textContent = theme.quote;
    }

    if (previewThemeName) {
      previewThemeName.textContent = theme.title;
    }

    if (previewLayoutName) {
      previewLayoutName.textContent =
        `${selectedLayout.toUpperCase()} · ${count} PHOTOS`;
    }

    if (previewEdition) {
      previewEdition.textContent = "VINTAGE MEETS COOL";
    }

    if (previewPhotos) {
      previewPhotos.replaceChildren();

      for (let i = 0; i < count; i++) {
        const photo = document.createElement("div");

        photo.className = "mini-photo";
        photo.style.backgroundImage =
          `url("${PREVIEW_IMAGES.vintage}")`;
        photo.style.backgroundSize = "cover";
        photo.style.backgroundPosition = "center";

        const number = document.createElement("span");
        number.textContent = String(i + 1).padStart(2, "0");

        photo.appendChild(number);
        previewPhotos.appendChild(photo);
      }
    }

    fitPreviewFrame();
  }

  layoutCards.forEach(card => {
    card.addEventListener("click", () => {
      layoutCards.forEach(item => {
        item.classList.remove("selected");
      });

      card.classList.add("selected");
      selectedLayout = card.dataset.layout || "classic";

      updatePreview();
    });
  });

  countInput?.addEventListener("change", updatePreview);

  window.addEventListener("resize", fitPreviewFrame);

  updatePreview();

  form.addEventListener("submit", event => {
    event.preventDefault();

    const photoCount = Number(countInput?.value || 2);

    if (!Number.isInteger(photoCount) || photoCount < 1) {
      alert("Please select a valid number of photos.");
      return;
    }

    const session = {
      theme: selectedTheme,
      layout: selectedLayout,
      photoCount,
      photoDate: dateInput?.value || todayLocalISO(),
      photos: [],
      currentFilter: "original"
    };

    if (!saveSession(session)) return;

    window.location.href = "camera.html";
  });
}

/* =====================================
   CAMERA
===================================== */

async function startCamera() {
  const video = document.getElementById("cameraVideo");
  const message = document.getElementById("cameraMessage");
  const shutter = document.getElementById("captureButton");

  if (!video) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    if (message) {
      message.textContent =
        "Camera access needs a secure connection. Open this site using HTTPS or localhost.";
      message.classList.remove("hidden");
    }

    if (shutter) shutter.disabled = true;
    return;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 960 }
      },
      audio: false
    });

    video.srcObject = cameraStream;
    await video.play();

    if (message) message.classList.add("hidden");
    if (shutter) shutter.disabled = false;

  } catch (error) {
    console.error("Camera access error:", error);

    if (message) {
      message.textContent = error.name === "NotAllowedError"
        ? "Camera permission was blocked. Allow camera access in your browser settings, then refresh this page."
        : "We couldn't start your camera. Check that it is connected and not being used by another app.";

      message.classList.remove("hidden");
    }

    if (shutter) shutter.disabled = true;
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
}

function applyFilter(name) {
  const video = document.getElementById("cameraVideo");

  if (video) {
    video.style.filter = FILTERS[name] || "none";
  }

  const session = getSession();

  if (session) {
    session.currentFilter = name;
    saveSession(session);
  }

  document.querySelectorAll(".filter-option").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === name
    );
  });
}

function initFilters() {
  document.querySelectorAll(".filter-option").forEach(button => {
    button.addEventListener("click", () => {
      applyFilter(button.dataset.filter || "original");
    });
  });
}

function updatePhotoProgress(session) {
  const current = session.photos?.length || 0;
  const total = session.photoCount || 0;

  const progressText = document.getElementById("progressText");
  const capturedCount = document.getElementById("capturedCount");
  const capturedPreviews = document.getElementById("capturedPreviews");

  if (progressText) {
    progressText.textContent = current >= total
      ? "All photos captured!"
      : `Photo ${current + 1} of ${total}`;
  }

  if (capturedCount) {
    capturedCount.textContent = `${current} / ${total}`;
  }

  if (capturedPreviews) {
    capturedPreviews.replaceChildren();

    (session.photos || []).forEach((photo, index) => {
      const image = document.createElement("img");

      image.src = photo.data;
      image.alt = `Captured photo ${index + 1}`;
      image.className = "captured-thumbnail";

      capturedPreviews.appendChild(image);
    });
  }
}

/* =====================================
   COUNTDOWN
===================================== */

function clearCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }

  if (countdownTimeout) {
    clearTimeout(countdownTimeout);
    countdownTimeout = null;
  }

  const countdown = document.getElementById("countdown");
  countdown?.classList.add("hidden");
}

function startCountdown(callback) {
  const countdown = document.getElementById("countdown");

  if (!countdown) {
    callback();
    return;
  }

  clearCountdown();

  let count = 3;

  countdown.classList.remove("hidden");
  countdown.textContent = count;

  countdownTimer = window.setInterval(() => {
    count--;

    if (count > 0) {
      countdown.textContent = count;
    } else {
      clearInterval(countdownTimer);
      countdownTimer = null;

      countdown.textContent = "SMILE!";

      countdownTimeout = window.setTimeout(() => {
        countdown.classList.add("hidden");
        countdownTimeout = null;
        callback();
      }, 450);
    }
  }, 1000);
}

/* =====================================
   CAMERA FRAME MATCHING
===================================== */

function getObjectPositionValue(value, containerSize, imageSize) {
  const parts = String(value || "50% 50%").trim().split(/\s+/);

  let x = parts[0] || "50%";
  let y = parts[1] || "50%";

  if (parts.length === 1) {
    y = "50%";
  }

  function calculate(position, container, image) {
    if (position === "left" || position === "top") return 0;
    if (position === "center") return (container - image) / 2;
    if (position === "right" || position === "bottom") return container - image;

    if (position.endsWith("%")) {
      const percent = parseFloat(position) / 100;
      return (container - image) * percent;
    }

    if (position.endsWith("px")) {
      return parseFloat(position);
    }

    return (container - image) / 2;
  }

  return {
    x: calculate(x, containerSize.width, imageSize.width),
    y: calculate(y, containerSize.height, imageSize.height)
  };
}

function capturePhoto() {
  const video = document.getElementById("cameraVideo");
  const session = getSession();
  const captureButton = document.getElementById("captureButton");

  if (!video || !session || !video.videoWidth || !video.videoHeight) {
    alert("Your camera is not ready yet. Please wait a moment and try again.");
    isCapturing = false;

    if (captureButton) captureButton.disabled = false;
    return;
  }

  try {
    const rect = video.getBoundingClientRect();
    const style = window.getComputedStyle(video);

    const outputWidth = Math.max(1, Math.round(rect.width * 2));
    const outputHeight = Math.max(1, Math.round(rect.height * 2));

    const canvas = document.createElement("canvas");
    canvas.width = outputWidth;
    canvas.height = outputHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to create capture canvas.");
    }

    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;

    const objectFit = style.objectFit || "fill";

    let drawWidth = videoWidth;
    let drawHeight = videoHeight;

    if (objectFit === "cover") {
      const scale = Math.max(
        outputWidth / videoWidth,
        outputHeight / videoHeight
      );

      drawWidth = videoWidth * scale;
      drawHeight = videoHeight * scale;

    } else if (objectFit === "contain") {
      const scale = Math.min(
        outputWidth / videoWidth,
        outputHeight / videoHeight
      );

      drawWidth = videoWidth * scale;
      drawHeight = videoHeight * scale;
    }

    const position = getObjectPositionValue(
      style.objectPosition,
      { width: outputWidth, height: outputHeight },
      { width: drawWidth, height: drawHeight }
    );

    context.fillStyle = "#000";
    context.fillRect(0, 0, outputWidth, outputHeight);

    context.save();

    const transform = style.transform;
    let mirrored = false;

    if (transform && transform !== "none") {
      try {
        mirrored = new DOMMatrixReadOnly(transform).a < 0;
      } catch (error) {
        mirrored = false;
      }
    }

    if (mirrored) {
      context.translate(outputWidth, 0);
      context.scale(-1, 1);
    }

    context.filter = style.filter || "none";

    context.drawImage(
      video,
      position.x,
      position.y,
      drawWidth,
      drawHeight
    );

    context.restore();

    currentReviewData = canvas.toDataURL("image/jpeg", 0.90);

    showCaptureReview(currentReviewData);

  } catch (error) {
    console.error("Capture error:", error);
    alert("Unable to capture your photo. Please try again.");

    currentReviewData = null;
    isCapturing = false;

    if (captureButton) captureButton.disabled = false;
  }
}

/* =====================================
   CAPTURE REVIEW
===================================== */

function showCaptureReview(photoData) {
  const review = document.getElementById("captureReview");
  const reviewPhoto = document.getElementById("reviewPhoto");
  const video = document.getElementById("cameraVideo");

  const captureButton = document.getElementById("captureButton");
  const retakeButton = document.getElementById("retakeButton");
  const confirmButton = document.getElementById("confirmPhotoButton");

  if (!review || !reviewPhoto) {
    currentReviewData = null;
    isCapturing = false;

    if (captureButton) captureButton.disabled = false;
    return;
  }

  reviewPhoto.src = photoData;
  review.classList.remove("hidden");

  video?.pause();

  if (retakeButton) {
    retakeButton.onclick = () => {
      if (!currentReviewData) return;

      review.classList.add("hidden");

      currentReviewData = null;
      isCapturing = false;

      if (captureButton) captureButton.disabled = false;

      video?.play().catch(error => {
        console.error("Unable to resume camera:", error);
      });
    };
  }

  if (confirmButton) {
    confirmButton.disabled = false;

    confirmButton.onclick = () => {
      if (!currentReviewData || confirmButton.disabled) return;

      confirmButton.disabled = true;

      const saved = confirmPhoto(currentReviewData);

      if (saved) {
        review.classList.add("hidden");

        currentReviewData = null;
        isCapturing = false;

        const updatedSession = getSession();

        if (
          updatedSession &&
          updatedSession.photos.length < updatedSession.photoCount
        ) {
          if (captureButton) captureButton.disabled = false;

          video?.play().catch(error => {
            console.error("Unable to resume camera:", error);
          });
        }

      } else {
        confirmButton.disabled = false;
      }
    };
  }
}

/* =====================================
   CONFIRM PHOTO
===================================== */

function confirmPhoto(photoData) {
  const session = getSession();

  if (!session) return false;

  session.photos = session.photos || [];

  if (session.photos.length >= session.photoCount) {
    return false;
  }

  session.photos.push({
    data: photoData,
    filter: session.currentFilter || "original"
  });

  if (!saveSession(session)) {
    session.photos.pop();
    return false;
  }

  updatePhotoProgress(session);

  if (session.photos.length >= session.photoCount) {
    stopCamera();
    window.location.href = "result.html";
    return true;
  }

  return true;
}

/* =====================================
   CAMERA PAGE INITIALIZATION
===================================== */

function initCameraPage() {
  const session = getSession();

  if (!session) {
    window.location.href = "setup.html";
    return;
  }

  updatePhotoProgress(session);
  initFilters();
  applyFilter(session.currentFilter || "original");

  startCamera();

  const captureButton = document.getElementById("captureButton");

  captureButton?.addEventListener("click", () => {
    if (captureButton.disabled || isCapturing) return;

    isCapturing = true;
    captureButton.disabled = true;

    startCountdown(() => {
      capturePhoto();
    });
  });

  window.addEventListener("beforeunload", () => {
    clearCountdown();
    stopCamera();
  });
}

/* =====================================
   PHOTO STRIP
===================================== */

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(
      new Error("A captured photo could not be loaded.")
    );

    image.src = source;
  });
}

function drawDecorations(ctx, theme, width, height, palette) {
  ctx.save();

  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;

  ctx.strokeRect(
    28,
    28,
    width - 56,
    height - 56
  );

  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 1;

  ctx.strokeRect(
    38,
    38,
    width - 76,
    height - 76
  );

  ctx.globalAlpha = 0.8;
  ctx.fillStyle = palette.accent;
  ctx.textAlign = "center";
  ctx.font = "28px Georgia";

  ctx.fillText(palette.symbol, 68, 96);
  ctx.fillText(palette.symbol, width - 68, 96);

  ctx.restore();
}

async function createStrip(session) {
  const canvas = document.getElementById("stripCanvas");

  if (!canvas) {
    throw new Error("Photo strip canvas is missing.");
  }

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Unable to create the photo strip canvas.");
  }

  const palette = THEMES.vintage;
  const photos = session.photos || [];
  const isGrid = session.layout === "grid";

  const width = isGrid ? 900 : 600;
  const padding = isGrid ? 62 : 54;

  const headerHeight = 170;
  const footerHeight = 230;
  const gap = 20;

  const columns = isGrid ? 2 : 1;
  const rows = Math.ceil(photos.length / columns);

  const photoWidth = isGrid
    ? (width - padding * 2 - gap) / 2
    : width - padding * 2;

  const photoHeight = photoWidth * 0.75;

  const photoAreaHeight =
    rows * photoHeight + Math.max(0, rows - 1) * gap;

  canvas.width = width;
  canvas.height = headerHeight + photoAreaHeight + footerHeight;

  const height = canvas.height;
  const center = width / 2;

  // BACKGROUND
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2
      ? "rgba(255,255,255,.09)"
      : "rgba(70,50,35,.035)";

    ctx.fillRect(
      Math.random() * width,
      Math.random() * height,
      2,
      2
    );
  }

  ctx.fillStyle = palette.paper;
  ctx.fillRect(16, 16, width - 32, height - 32);

  drawDecorations(ctx, session.theme, width, height, palette);

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(15, 15, width - 30, height - 30);

  // HEADER
  ctx.textAlign = "center";
  ctx.fillStyle = palette.accent;
  ctx.font = "12px monospace";

  ctx.fillText(
    "✦  IT'S A SNAP PHOTOBOOTH  ✦",
    center,
    70
  );

  ctx.fillStyle = palette.ink;
  ctx.font = "italic 29px Georgia";

  ctx.fillText(
    palette.quote,
    center,
    112,
    width - 90
  );

  ctx.fillStyle = palette.accent;
  ctx.font = "13px monospace";

  ctx.fillText(
    palette.title,
    center,
    145
  );

  // PHOTOS
  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i];
    const image = await loadImage(photo.data);

    const col = isGrid ? i % 2 : 0;
    const row = isGrid ? Math.floor(i / 2) : i;

    const x = padding + col * (photoWidth + gap);
    const y = headerHeight + row * (photoHeight + gap);

    ctx.fillStyle = palette.line;

    ctx.fillRect(
      x - 6,
      y - 6,
      photoWidth + 12,
      photoHeight + 12
    );

    ctx.fillStyle = "#fffaf0";

    ctx.fillRect(
      x - 3,
      y - 3,
      photoWidth + 6,
      photoHeight + 6
    );

    // KEEP PHOTO PROPORTIONS WITHOUT STRETCHING
    ctx.fillStyle = "#292725";
    ctx.fillRect(x, y, photoWidth, photoHeight);

    const scale = Math.min(
      photoWidth / image.width,
      photoHeight / image.height
    );

    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;

    const drawX = x + (photoWidth - drawWidth) / 2;
    const drawY = y + (photoHeight - drawHeight) / 2;

    ctx.drawImage(
      image,
      drawX,
      drawY,
      drawWidth,
      drawHeight
    );
  }

  // FOOTER
  const footerY = headerHeight + photoAreaHeight + 25;

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.moveTo(width * 0.28, footerY + 10);
  ctx.lineTo(width * 0.72, footerY + 10);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = palette.ink;
  ctx.font = "15px monospace";

  ctx.fillText(
    formatDate(session.photoDate),
    center,
    footerY + 52
  );

  ctx.fillStyle = palette.accent;
  ctx.font = "italic 24px Georgia";

  ctx.fillText(
    "Made of memories.",
    center,
    footerY + 95
  );

  ctx.fillStyle = palette.ink;
  ctx.font = "bold 19px Georgia";

  ctx.fillText(
    "IT'S A SNAP",
    center,
    footerY + 137
  );

  ctx.fillStyle = palette.accent;
  ctx.font = "11px monospace";

  ctx.fillText(
    "KEEP THIS MEMORY",
    center,
    footerY + 170
  );

  return canvas;
}

/* =====================================
   RESULT PAGE
===================================== */

async function initResultPage() {
  const session = getSession();
  const canvas = document.getElementById("stripCanvas");
  const downloadPNGButton = document.getElementById("downloadPNG");
  const downloadPDFButton = document.getElementById("downloadPDF");

  if (!session || !session.photos || session.photos.length === 0) {
    alert("No captured photos found. Please take your photos again.");
    window.location.href = "setup.html";
    return;
  }

  if (downloadPNGButton) downloadPNGButton.disabled = true;
  if (downloadPDFButton) downloadPDFButton.disabled = true;

  try {
    await createStrip(session);

    if (canvas) {
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "auto";
    }

    if (downloadPNGButton) {
      downloadPNGButton.disabled = false;
      downloadPNGButton.addEventListener("click", downloadPNG);
    }

    if (downloadPDFButton) {
      downloadPDFButton.disabled = false;
      downloadPDFButton.addEventListener("click", downloadPDF);
    }

  } catch (error) {
    console.error("Unable to create photo strip:", error);

    const preview = document.querySelector(".strip-preview");

    if (preview) {
      preview.textContent =
        "Unable to display your photo strip. Please try again.";
    }
  }
}

/* =====================================
   DOWNLOAD PNG
===================================== */

function downloadPNG() {
  const canvas = document.getElementById("stripCanvas");

  if (!canvas || !canvas.width || !canvas.height) {
    alert("Your photo strip is not ready yet.");
    return;
  }

  try {
    const link = document.createElement("a");

    link.download = "its-a-snap-photo-strip.png";
    link.href = canvas.toDataURL("image/png");

    document.body.appendChild(link);
    link.click();
    link.remove();

  } catch (error) {
    console.error("PNG download error:", error);
    alert("Unable to download your photo strip. Please try again.");
  }
}

/* =====================================
   DOWNLOAD PDF
===================================== */

function downloadPDF() {
  const canvas = document.getElementById("stripCanvas");

  if (!canvas || !canvas.width || !canvas.height) {
    alert("Your photo strip is not ready yet.");
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("PDF generator could not load. Please refresh the page and try again.");
    return;
  }

  try {
    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "in",
      format: [4, 6]
    });

    const imageData = canvas.toDataURL("image/png");

    const pageWidth = 4;
    const pageHeight = 6;

    const margin = 0.10;
    const gap = 0.10;

    const copyWidth = (pageWidth - margin * 2 - gap) / 2;
    const copyHeight = pageHeight - margin * 2;

    const scale = Math.min(
      copyWidth / canvas.width,
      copyHeight / canvas.height
    );

    const imageWidth = canvas.width * scale;
    const imageHeight = canvas.height * scale;

    const firstX = margin + (copyWidth - imageWidth) / 2;

    const secondX = margin + copyWidth + gap +
      (copyWidth - imageWidth) / 2;

    const y = (pageHeight - imageHeight) / 2;

    pdf.addImage(
      imageData,
      "PNG",
      firstX,
      y,
      imageWidth,
      imageHeight
    );

    pdf.addImage(
      imageData,
      "PNG",
      secondX,
      y,
      imageWidth,
      imageHeight
    );

    pdf.save("its-a-snap-photo-strip.pdf");

  } catch (error) {
    console.error("PDF download error:", error);
    alert("Unable to create your PDF. Please try again.");
  }
}

/* =====================================
   STARTUP
===================================== */

document.addEventListener("DOMContentLoaded", () => {
  const page = pageName();

  if (page === "setup.html") {
    initSetupPage();
  }

  if (page === "camera.html") {
    initCameraPage();
  }

  if (page === "result.html") {
    initResultPage();
  }
});
