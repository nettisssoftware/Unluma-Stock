class GalleryUI {
  constructor(masonry, api) {
    this.masonry = masonry;
    this.api = api;
    this.loadingIndicator = document.getElementById("loadingIndicator");
    this.backToTopBtn = document.getElementById("backToTop");
    this.currentTab = "images";
    this.videosUI = null;
    this.createActionSheet();
    this.initEventListeners();
  }

  initEventListeners() {
    window.addEventListener("scroll", this.handleScroll.bind(this));

    if (this.backToTopBtn) {
      this.backToTopBtn.addEventListener("click", this.scrollToTop.bind(this));
    }

    document.querySelectorAll(".tab-button").forEach((button) => {
      button.addEventListener("click", (event) => {
        this.switchTab(event.currentTarget.dataset.tab);
      });
    });

    const bottomNavButtons = document.querySelectorAll(".bottom-nav-button");
    bottomNavButtons.forEach((button) => {
      button.addEventListener("click", () => {
        bottomNavButtons.forEach((item) => {
          const isActive = item === button;
          item.classList.toggle("active", isActive);
          item.setAttribute("aria-pressed", String(isActive));
        });
      });
    });
  }

  createActionSheet() {
    this.actionOverlay = document.createElement("div");
    this.actionOverlay.className = "action-sheet-overlay";
    this.actionOverlay.setAttribute("aria-hidden", "true");
    this.actionOverlay.innerHTML = `
      <section class="action-sheet" role="dialog" aria-modal="true" aria-label="Acciones del elemento">
        <button class="action-sheet-close" type="button" aria-label="Cerrar"><span class="material-symbols-outlined" translate="no">close</span></button>
        <div class="action-sheet-preview"><img class="action-sheet-thumbnail" alt="Vista previa del elemento seleccionado"></div>
        <div class="action-sheet-actions">
          <button class="action-sheet-action" type="button" data-action="copy"><span class="material-symbols-outlined" translate="no">link</span><span>Copiar enlace</span></button>
          <button class="action-sheet-action" type="button" data-action="download"><span class="material-symbols-outlined" translate="no">download</span><span class="action-label">Descargar</span></button>
          <button class="action-sheet-action" type="button" data-action="maximum"><span class="material-symbols-outlined" translate="no">high_quality</span><span>Descargar con calidad máxima</span></button>
          <button class="action-sheet-action" type="button" data-action="share"><span class="material-symbols-outlined" translate="no">share</span><span class="share-label">Compartir</span></button>
        </div>
      </section>`;
    document.body.appendChild(this.actionOverlay);
    this.actionSheet = this.actionOverlay.querySelector(".action-sheet");
    this.actionPreview = this.actionOverlay.querySelector(".action-sheet-thumbnail");
    this.actionOverlay.addEventListener("click", (event) => {
      if (event.target === this.actionOverlay) this.closeActionSheet();
    });
    this.actionSheet.querySelector(".action-sheet-close").addEventListener("click", () => this.closeActionSheet());
    this.actionSheet.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", () => this.runAction(button.dataset.action));
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.actionOverlay.classList.contains("show")) this.closeActionSheet();
    });
  }

  openActionSheet(resource, type, thumbnailUrl) {
    this.selectedResource = resource;
    this.selectedResourceType = type;
    this.actionPreview.src = thumbnailUrl || "";
    this.actionPreview.alt = type === "video" ? "Portada del video seleccionado" : (resource.alt || "Imagen seleccionada");
    this.actionSheet.querySelector(".action-label").textContent = type === "video" ? "Descargar video" : "Descargar imagen";
    this.actionSheet.querySelector(".share-label").textContent = type === "video" ? "Compartir video" : "Compartir imagen";
    this.actionOverlay.classList.add("show");
    this.actionOverlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("action-sheet-open");
  }

  closeActionSheet() {
    this.actionOverlay.classList.remove("show");
    this.actionOverlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("action-sheet-open");
  }

  getVideoFile(videoData, maximum = false) {
    const files = Array.isArray(videoData.video_files) ? videoData.video_files : [];
    const valid = files.filter((file) => file?.link);
    if (!valid.length) return null;
    const dimensioned = valid.filter((file) => Number(file.width) > 0 && Number(file.height) > 0);
    if (!dimensioned.length) return valid[0];
    const candidates = maximum ? dimensioned : dimensioned.filter((file) => Number(file.width) * Number(file.height) <= 1920 * 1080);
    const pool = candidates.length ? candidates : dimensioned;
    return [...pool].sort((a, b) => Number(b.width) * Number(b.height) - Number(a.width) * Number(a.height))[0];
  }

  async runAction(action) {
    const resource = this.selectedResource;
    const type = this.selectedResourceType;
    if (!resource || !type) return;
    const standardVideo = type === "video" ? this.getVideoFile(resource, false) : null;
    const maximumVideo = type === "video" ? this.getVideoFile(resource, true) : null;
    const standardUrl = type === "image" ? (resource.src?.large || resource.src?.medium || resource.src?.original) : standardVideo?.link;
    const maximumUrl = type === "image" ? (resource.src?.original || resource.src?.large) : maximumVideo?.link;
    const pageUrl = resource.url || (type === "image" ? resource.src?.original : standardVideo?.link);
    try {
      if (action === "copy") {
        if (!pageUrl) throw new Error("El recurso no tiene un enlace disponible.");
        await navigator.clipboard.writeText(pageUrl);
        this.showActionFeedback("Enlace copiado");
      } else if (action === "download" || action === "maximum") {
        const url = action === "maximum" ? maximumUrl : standardUrl;
        if (!url) throw new Error("No hay un archivo disponible para descargar.");
        const suffix = action === "maximum" ? "_max" : "";
        const filename = type === "video" ? `pexels_video_${resource.id}${suffix}.mp4` : `pexels_${resource.id}${suffix}.jpg`;
        this.downloadResource(url, filename, type);
        this.closeActionSheet();
      } else if (action === "share") {
        if (!pageUrl) throw new Error("El recurso no tiene un enlace para compartir.");
        if (typeof navigator.share === "function") {
          await navigator.share({
            title: type === "video" ? "Video de Pexels" : (resource.alt || "Imagen de Pexels"),
            text: type === "video" ? "Mira este video en Unluma." : "Mira esta imagen en Unluma.",
            url: pageUrl
          });
          this.closeActionSheet();
        } else {
          await navigator.clipboard.writeText(pageUrl);
          this.showActionFeedback("Compartir no está disponible; enlace copiado");
        }
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Error en acción del recurso:", error);
        this.showActionFeedback(error.message || "No se pudo completar la acción");
      }
    }
  }

  downloadResource(url, filename, type) {
    if (type === "video") {
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }
    fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Download failed: ${response.status}`);
      return response.blob();
    }).then((blob) => {
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    }).catch((error) => {
      console.error("Error al descargar el recurso:", error);
      this.showActionFeedback("No se pudo descargar el recurso");
    });
  }

  showActionFeedback(message) {
    let feedback = document.querySelector(".action-sheet-feedback");
    if (!feedback) {
      feedback = document.createElement("div");
      feedback.className = "action-sheet-feedback";
      document.body.appendChild(feedback);
    }
    feedback.textContent = message;
    feedback.classList.add("show");
    window.clearTimeout(this.feedbackTimeout);
    this.feedbackTimeout = window.setTimeout(() => feedback.classList.remove("show"), 2200);
  }

  handleScroll() {
    if (this.backToTopBtn) {
      this.backToTopBtn.classList.toggle("show", window.pageYOffset > 300);
    }

    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;

    if (
      scrollTop + windowHeight >= documentHeight - 800 &&
      !this.api.isLoading &&
      this.api.hasMore
    ) {
      this.loadCurrentTabContent();
    }
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  reloadCurrentTabContent() {
    this.masonry.container.innerHTML = "";
    this.masonry.createColumns();
    this.api.currentPage = 0;
    this.api.hasMore = true;
    this.loadCurrentTabContent();
    this.scrollToTop();
  }

  async loadCurrentTabContent() {
    if (this.currentTab === "images") {
      await this.loadMoreImages();
    } else if (this.currentTab === "videos" && this.videosUI) {
      await this.videosUI.loadVideos(this.api.currentPage + 1);
    }
  }

  async loadMoreImages() {
    if (this.currentTab !== "images" || this.api.isLoading || !this.api.hasMore) return;

    try {
      const nextPage = this.api.currentPage + 1;
      const data = await this.api.fetchImages(nextPage, 10);
      if (!data || !Array.isArray(data.photos) || data.photos.length === 0) return;

      const photos = data.photos;
      const skeletonStart = performance.now();
      const skeletons = this.masonry.addSkeletonItems(photos.map((photo) => ({
        kind: "image",
        aspectRatio: Number(photo.width) > 0 && Number(photo.height) > 0
          ? photo.width / photo.height
          : 4 / 3,
      })));

      await Promise.all([
        Promise.all(photos.map((photo) => this.preloadGalleryImage(photo.src?.medium))),
        this.waitForSkeletonVisibility(skeletonStart),
      ]);

      photos.forEach((photo, index) => {
        this.masonry.replaceItem(skeletons[index], this.createImageElement(photo));
      });
    } catch (error) {
      console.error("Error loading images:", error);
    } finally {
      this.hideLoadingIndicator();
    }
  }

  preloadGalleryImage(url) {
    if (!url) return Promise.resolve(false);
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = url;
      if (image.complete) resolve(image.naturalWidth > 0);
    });
  }

  waitForSkeletonVisibility(startTime) {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        const remaining = Math.max(0, 240 - (performance.now() - startTime));
        window.setTimeout(resolve, remaining);
      });
    });
  }

  createImageElement(photo) {
    const item = document.createElement("div");
    item.className = "masonry-item";
    item.dataset.photoId = photo.id;

    const img = document.createElement("img");
    img.className = "masonry-image";
    img.src = photo.src.medium;
    img.alt = photo.alt || "Imagen de Unluma Photos.";
    img.loading = "eager";

    if (photo.width && photo.height) {
      img.width = photo.width;
      img.height = photo.height;
      img.style.aspectRatio = `${photo.width} / ${photo.height}`;
      img.style.width = "100%";
      img.style.height = "auto";
      img.style.display = "block";
      img.style.borderRadius = "16px";
    }

    img.addEventListener("load", () => {
      const highResImg = new Image();
      highResImg.src = photo.src.large;
      highResImg.onload = () => {
        img.src = highResImg.src;
      };
    });

    const info = document.createElement("div");
    info.className = "image-info";

    const photographer = document.createElement("div");
    photographer.className = "photographer";
    photographer.textContent = photo.photographer || "Pexels";

    const actions = document.createElement("div");
    actions.className = "image-actions";

    const moreBtn = document.createElement("button");
    moreBtn.className = "more-btn";
    moreBtn.type = "button";
    moreBtn.setAttribute("aria-label", "Image actions");
    moreBtn.innerHTML = '<span class="material-symbols-outlined" translate="no">more_horiz</span>';

    moreBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      this.openActionSheet(photo, "image", photo.src?.medium || photo.src?.large || photo.src?.original);
    });
    actions.appendChild(moreBtn);
    info.appendChild(photographer);
    info.appendChild(actions);
    item.appendChild(img);
    item.appendChild(info);
    return item;
  }

  hideLoadingIndicator() {
    if (this.loadingIndicator) {
      this.loadingIndicator.style.display = "none";
      this.loadingIndicator.innerHTML = "";
    }
  }

  switchTab(tabName) {
    document.querySelectorAll(".tab-button").forEach((button) => {
      button.classList.toggle("active", button.dataset.tab === tabName);
    });

    this.currentTab = tabName;
    if (tabName === "videos" && !this.videosUI) {
      this.initializeVideosUI();
    }
    this.reloadCurrentTabContent();
  }

  initializeVideosUI() {
    this.videosUI = new VideosUI(this.masonry, this.api, this);
  }

  clearGallery() {
    this.masonry.container.innerHTML = "";
    this.masonry.createColumns();
  }
}

class VideosUI {
  constructor(masonry, api, galleryUI) {
    this.masonry = masonry;
    this.api = api;
    this.galleryUI = galleryUI;
    this.isLoadingVideos = false;
  }

  createVideoElement(videoData) {
    const item = document.createElement("div");
    item.className = "masonry-item video-item";

    const thumbnail = document.createElement("div");
    thumbnail.className = "video-thumbnail";

    const img = document.createElement("img");
    img.className = "masonry-image";
    img.src = videoData.video_pictures?.[0]?.picture || "";
    img.alt = videoData.user?.name || "Video de Pexels";
    img.loading = "lazy";

    const width = Number(videoData.width) > 0 ? Number(videoData.width) : 16;
    const height = Number(videoData.height) > 0 ? Number(videoData.height) : 9;
    img.width = width;
    img.height = height;
    img.style.aspectRatio = `${width} / ${height}`;
    img.style.width = "100%";
    img.style.height = "auto";
    img.style.display = "block";

    const duration = document.createElement("div");
    duration.className = "video-duration";
    duration.innerHTML = `<span class="material-symbols-outlined" translate="no">slow_motion_video</span><span>${this.formatDuration(videoData.duration)}</span>`;

    thumbnail.appendChild(img);
    thumbnail.appendChild(duration);

    const info = document.createElement("div");
    info.className = "video-info";

    const videographer = document.createElement("div");
    videographer.className = "videographer";
    videographer.textContent = videoData.user?.name || "Pexels";

    const actions = document.createElement("div");
    actions.className = "video-actions";

    const moreBtn = document.createElement("button");
    moreBtn.className = "more-btn";
    moreBtn.type = "button";
    moreBtn.setAttribute("aria-label", "Video actions");
    moreBtn.innerHTML = '<span class="material-symbols-outlined" translate="no">more_horiz</span>';

    moreBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      this.galleryUI.openActionSheet(videoData, "video", videoData.video_pictures?.[0]?.picture || "");
    });
    actions.appendChild(moreBtn);
    info.appendChild(videographer);
    info.appendChild(actions);
    item.appendChild(thumbnail);
    item.appendChild(info);
    return item;
  }

  formatDuration(seconds) {
    if (!seconds) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  }

  async loadVideos(page = 1) {
    if (!this.api || this.isLoadingVideos || this.api.isLoading || !this.api.hasMore) return false;
    this.isLoadingVideos = true;

    try {
      const data = await this.api.fetchVideos(page, 10);
      if (!data || !Array.isArray(data.videos) || data.videos.length === 0) return false;

      const videos = data.videos;
      const skeletonStart = performance.now();
      const skeletons = this.masonry.addSkeletonItems(videos.map((video) => ({
        kind: "video",
        aspectRatio: Number(video.width) > 0 && Number(video.height) > 0
          ? video.width / video.height
          : 16 / 9,
      })));

      await Promise.all([
        Promise.all(videos.map((video) => this.preloadVideoThumbnail(video.video_pictures?.[0]?.picture))),
        this.waitForSkeletonVisibility(skeletonStart),
      ]);

      videos.forEach((video, index) => {
        this.masonry.replaceItem(skeletons[index], this.createVideoElement(video));
      });
      return true;
    } catch (error) {
      console.error("Error loading videos:", error);
      return false;
    } finally {
      this.isLoadingVideos = false;
    }
  }

  preloadVideoThumbnail(url) {
    if (!url) return Promise.resolve(false);
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = url;
      if (image.complete) resolve(image.naturalWidth > 0);
    });
  }

  waitForSkeletonVisibility(startTime) {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        const remaining = Math.max(0, 240 - (performance.now() - startTime));
        window.setTimeout(resolve, remaining);
      });
    });
  }
}
