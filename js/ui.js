class GalleryUI {
  constructor(masonry, api) {
    this.masonry = masonry;
    this.api = api;
    this.loadingIndicator = document.getElementById("loadingIndicator");
    this.backToTopBtn = document.getElementById("backToTop");
    this.currentTab = "images";
    this.videosUI = null;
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

    const dropdown = document.createElement("div");
    dropdown.className = "dropdown-menu";

    const downloadBtn = document.createElement("button");
    downloadBtn.className = "dropdown-item";
    downloadBtn.type = "button";
    downloadBtn.innerHTML = '<span class="material-symbols-outlined" translate="no">download</span> Descargar';
    downloadBtn.addEventListener("click", () => {
      this.downloadImage(photo.src.original, photo.alt || "imagen_pexels");
    });

    dropdown.appendChild(downloadBtn);
    moreBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      dropdown.classList.toggle("show");
    });
    document.addEventListener("click", () => dropdown.classList.remove("show"));

    actions.appendChild(moreBtn);
    actions.appendChild(dropdown);
    info.appendChild(photographer);
    info.appendChild(actions);
    item.appendChild(img);
    item.appendChild(info);
    return item;
  }

  downloadImage(url, filename) {
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`Download failed: ${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        window.URL.revokeObjectURL(blobUrl);
        link.remove();
      })
      .catch((error) => console.error("Error al descargar la imagen:", error));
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
    this.videosUI = new VideosUI(this.masonry, this.api);
  }

  clearGallery() {
    this.masonry.container.innerHTML = "";
    this.masonry.createColumns();
  }
}

class VideosUI {
  constructor(masonry, api) {
    this.masonry = masonry;
    this.api = api;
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

    const dropdown = document.createElement("div");
    dropdown.className = "dropdown-menu";

    const downloadBtn = document.createElement("button");
    downloadBtn.className = "dropdown-item";
    downloadBtn.type = "button";
    downloadBtn.innerHTML = '<span class="material-symbols-outlined" translate="no">download</span> Descargar';
    downloadBtn.addEventListener("click", () => this.downloadVideo(videoData));

    dropdown.appendChild(downloadBtn);
    moreBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      dropdown.classList.toggle("show");
    });
    document.addEventListener("click", () => dropdown.classList.remove("show"));

    actions.appendChild(moreBtn);
    actions.appendChild(dropdown);
    info.appendChild(videographer);
    info.appendChild(actions);
    item.appendChild(thumbnail);
    item.appendChild(info);
    return item;
  }

  downloadVideo(videoData) {
    const files = Array.isArray(videoData.video_files) ? videoData.video_files : [];
    const validFiles = files.filter((file) => file?.link);
    if (!validFiles.length) return;

    const withDimensions = validFiles.filter((file) => Number(file.width) > 0 && Number(file.height) > 0);
    const maxBalancedPixels = 1920 * 1080;
    const balancedFiles = withDimensions.filter((file) => Number(file.width) * Number(file.height) <= maxBalancedPixels);
    const candidates = balancedFiles.length ? balancedFiles : withDimensions;
    const selected = candidates.length
      ? [...candidates].sort((a, b) => {
          const pixelsA = Number(a.width) * Number(a.height);
          const pixelsB = Number(b.width) * Number(b.height);
          return balancedFiles.length ? pixelsB - pixelsA : pixelsA - pixelsB;
        })[0]
      : validFiles[0];

    const link = document.createElement("a");
    link.href = selected.link;
    link.download = `pexels_video_${videoData.id}.mp4`;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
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
