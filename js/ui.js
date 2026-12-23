class GalleryUI {
  constructor(masonry, api) {
    this.masonry = masonry;
    this.api = api;
    this.loadingIndicator = document.getElementById("loadingIndicator");
    this.backToTopBtn = document.getElementById("backToTop");
    this.filterModal = document.getElementById("filterModal");

    // Elementos del modal de imagen
    this.imageModal = document.getElementById("imageModal");
    this.modalImage = document.getElementById("modalImage");
    this.modalPhotographer = document.getElementById("modalPhotographer");
    this.modalDescription = document.getElementById("modalDescription");
    this.modalDownload = document.getElementById("modalDownload");
    this.modalShare = document.getElementById("modalShare");

    // Método constructor para los tabs
    this.currentTab = "images";
    this.videosUI = null;

    // Elementos del modal de compartir
    this.shareModal = document.getElementById("shareModal");
    this.currentShareUrl = "";
    this.currentShareTitle = "";

    // Historial de búsquedas
    this.searchHistory =
      JSON.parse(localStorage.getItem("pexelsSearchHistory")) || [];

    // Elementos de paleta de colores
    this.colorCircles = [];

    this.initEventListeners();
  }

  initEventListeners() {
    // Scroll infinito
    window.addEventListener("scroll", this.handleScroll.bind(this));

    // Botón volver arriba
    if (this.backToTopBtn) {
      this.backToTopBtn.addEventListener("click", this.scrollToTop.bind(this));
    }

    // Filtros
    const filterBtn = document.getElementById("filterBtn");
    if (filterBtn) {
      filterBtn.addEventListener("click", () => {
        this.showFilterModal();
      });
    }

    const closeFilter = document.querySelector(".close");
    if (closeFilter) {
      closeFilter.addEventListener("click", () => {
        this.hideFilterModal();
      });
    }

    const applyFilters = document.getElementById("applyFilters");
    if (applyFilters) {
      applyFilters.addEventListener("click", () => {
        this.applyFilters();
      });
    }

    // Tabs de imágenes/Videos
    document.querySelectorAll(".tab-button").forEach((button) => {
      button.addEventListener("click", (e) => {
        this.switchTab(e.currentTarget.dataset.tab);
      });
    });

    // Navegación inferior: mantener un único botón activo.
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

    // Modal de imagen
    const closeModalBtn = document.querySelector(".modal-close-btn");
    if (closeModalBtn) {
      closeModalBtn.addEventListener("click", () => {
        this.hideImageModal();
      });
    }

    if (this.modalDownload) {
      this.modalDownload.addEventListener("click", () => {
        this.downloadImage(
          this.currentModalImageUrl,
          this.currentModalImageAlt,
        );
      });
    }

    if (this.modalShare) {
      this.modalShare.addEventListener("click", () => {
        this.shareImage(this.currentModalImageUrl, this.currentModalImageAlt);
      });
    }

    // Modal de compartir
    const shareCloseBtn = document.querySelector(".share-close-btn");
    if (shareCloseBtn) {
      shareCloseBtn.addEventListener("click", () => {
        this.hideShareModal();
      });
    }

    // Botones de compartir en redes
    document.querySelectorAll(".share-option-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const platform = e.currentTarget.dataset.platform;
        this.shareToPlatform(platform);
      });
    });

    // Botón apoyar página
    const supportBtn = document.querySelector(".support-btn");
    if (supportBtn) {
      supportBtn.addEventListener("click", () => {
        this.supportPage();
      });
    }

    // Botón compartir página
    const sharePageBtn = document.querySelector(".share-page-btn");
    if (sharePageBtn) {
      sharePageBtn.addEventListener("click", () => {
        this.sharePage();
      });
    }

    // Cerrar modales al hacer clic fuera
    window.addEventListener("click", (e) => {
      if (this.imageModal && e.target === this.imageModal) {
        this.hideImageModal();
      }
      if (this.filterModal && e.target === this.filterModal) {
        this.hideFilterModal();
      }
      if (this.shareModal && e.target === this.shareModal) {
        this.hideShareModal();
      }
    });

    // Escuchar solicitudes de compartir desde videos
    window.addEventListener("videoShareRequest", (e) => {
      this.showShareModal(e.detail.url, e.detail.title);
    });
  }

  handleScroll() {
    // Mostrar/ocultar botón volver arriba
    if (window.pageYOffset > 300) {
      this.backToTopBtn.classList.add("show");
    } else {
      this.backToTopBtn.classList.remove("show");
    }

    // Cargar más contenido cuando el usuario se acerca al final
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
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  showFilterModal() {
    this.filterModal.classList.add("show");
  }

  hideFilterModal() {
    this.filterModal.classList.remove("show");
  }

  applyFilters() {
    const query = document.getElementById("searchQuery").value;
    const orientation = document.getElementById("orientation").value;
    const color = document.getElementById("color").value;
    const size = document.getElementById("size").value;

    this.api.setFilters(query, orientation, color, size);
    this.reloadCurrentTabContent();
    this.hideFilterModal();
  }

  reloadCurrentTabContent() {
    // Limpiar galería completamente
    this.masonry.container.innerHTML = "";
    this.masonry.createColumns();

    // Reiniciar paginación
    this.api.currentPage = 0;
    this.api.hasMore = true;

    // Los skeletons son el único indicador de carga de la galería.
    // El mensaje legado ocupaba una tarjeta real y alteraba las alturas del Masonry.

    // Cargar contenido según tab activo
    this.loadCurrentTabContent();

    // Scroll al principio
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

      // Garantiza al menos un frame pintado y un breve tiempo visible,
      // incluso cuando las miniaturas llegan desde caché.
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
    img.alt = photo.alt || "Imágen de Unluma Photos. ";
    img.loading = "eager";

    // ⭐ CLAVE: Reservar el espacio de la imagen ANTES de que cargue
    // Esto permite que el masonry calcule la altura correcta desde el primer frame
    if (photo.width && photo.height) {
      img.width = photo.width;
      img.height = photo.height;
      img.style.aspectRatio = `${photo.width} / ${photo.height}`;
      img.style.width = "100%";
      img.style.height = "auto";
      img.style.display = "block";
      img.style.borderRadius = "16px";
    }

    // Evento para abrir modal
    img.addEventListener("click", () => {
      this.showImageModal(photo);
    });

    // Cargar imagen de alta resolución después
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
    photographer.textContent = `${photo.photographer}`;

    const actions = document.createElement("div");
    actions.className = "image-actions";

    const moreBtn = document.createElement("button");
    moreBtn.className = "more-btn";
    moreBtn.innerHTML =
      '<span class="material-symbols-outlined" translate="no">more_horiz</span>';

    const dropdown = document.createElement("div");
    dropdown.className = "dropdown-menu";

    const downloadBtn = document.createElement("button");
    downloadBtn.className = "dropdown-item";
    downloadBtn.innerHTML =
      '<span class="material-symbols-outlined" translate="no">download</span> Descargar';
    downloadBtn.addEventListener("click", () => {
      this.downloadImage(photo.src.original, photo.alt || "imagen_pexels");
    });

    const shareBtn = document.createElement("button");
    shareBtn.className = "dropdown-item";
    shareBtn.innerHTML =
      '<span class="material-symbols-outlined" translate="no">share</span> Compartir';
    shareBtn.addEventListener("click", () => {
      this.shareImage(
        photo.src.original,
        photo.alt || "Imágen de Unluma Photos. ",
      );
    });

    dropdown.appendChild(downloadBtn);
    dropdown.appendChild(shareBtn);

    moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdown.classList.toggle("show");
    });

    document.addEventListener("click", () => {
      dropdown.classList.remove("show");
    });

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
      .then((response) => response.blob())
      .then((blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(blobUrl);
        document.body.removeChild(a);

        // Mostrar modal de compartir después de descargar
        setTimeout(() => {
          this.showShareModal(url, filename);
        }, 500);
      })
      .catch((error) => console.error("Error al descargar la imagen:", error));
  }

  shareImage(url, title) {
    this.showShareModal(url, title);
  }

  showLoadingIndicator() {
    // Los Skeletons se crean después de recibir las dimensiones de Pexels.
    if (this.loadingIndicator) this.loadingIndicator.style.display = "none";
  }

  hideLoadingIndicator() {
    if (this.loadingIndicator) {
      this.loadingIndicator.style.display = "none";
      this.loadingIndicator.innerHTML = "";
    }
  }

  // Métodos para el modal de imagen
  showImageModal(photo) {
    this.currentModalImageUrl = photo.src.original;
    this.currentModalImageAlt = photo.alt || "Imágen de Unluma Photos. ";

    this.modalImage.src = photo.src.large;
    this.modalPhotographer.textContent = `Foto de: ${photo.photographer}`;
    this.modalDescription.textContent =
      photo.alt || "The author did not add a description for this image.";

    // Actualizar paleta de colores
    this.updateColorPalette(photo);

    this.imageModal.classList.add("show");
    document.body.style.overflow = "hidden";
  }

  hideImageModal() {
    this.imageModal.classList.remove("show");
    document.body.style.overflow = "";
  }

  // Métodos para el historial de búsquedas
  saveToSearchHistory(query) {
    if (!query.trim()) return;

    // Eliminar duplicados y mantener solo los últimos 10
    this.searchHistory = this.searchHistory.filter((item) => item !== query);
    this.searchHistory.unshift(query);
    this.searchHistory = this.searchHistory.slice(0, 10);

    localStorage.setItem(
      "pexelsSearchHistory",
      JSON.stringify(this.searchHistory),
    );
    this.renderSearchHistory();
  }

  renderSearchHistory() {
    const historyList = document.querySelector(".history-list");
    const clearHistoryBtn = document.querySelector(".clear-history");

    if (!historyList) return;

    if (this.searchHistory.length === 0) {
      historyList.innerHTML =
        '<p style="color: #666; font-size: 0.9rem;">No hay búsquedas recientes</p>';
      return;
    }

    historyList.innerHTML = this.searchHistory
      .map(
        (query) =>
          `<div class="history-item" data-query="${query}">${query}</div>`,
      )
      .join("");

    // Agregar event listeners a los items del historial
    document.querySelectorAll(".history-item").forEach((item) => {
      item.addEventListener("click", () => {
        document.getElementById("searchQuery").value = item.dataset.query;
      });
    });

    // Event listener para limpiar historial
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener("click", () => {
        this.clearSearchHistory();
      });
    }
  }

  clearSearchHistory() {
    this.searchHistory = [];
    localStorage.removeItem("pexelsSearchHistory");
    this.renderSearchHistory();
  }

  // Métodos para el modal de compartir
  showShareModal(url, title) {
    this.currentShareUrl = url;
    this.currentShareTitle = title;
    this.shareModal.classList.add("show");
  }

  hideShareModal() {
    this.shareModal.classList.remove("show");
  }

  shareToPlatform(platform) {
    const encodedUrl = encodeURIComponent(this.currentShareUrl);
    const encodedTitle = encodeURIComponent(this.currentShareTitle);
    let shareUrl = "";

    switch (platform) {
      case "whatsapp":
        shareUrl = `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`;
        break;
      case "pinterest":
        shareUrl = `https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedTitle}`;
        break;
      case "facebook":
        shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
        break;
      case "instagram":
        shareUrl = `instagram://app`;
        break;
      case "twitter":
        shareUrl = `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`;
        break;
      case "gmail":
        shareUrl = `https://mail.google.com/mail/?view=cm&su=${encodedTitle}&body=${encodedUrl}`;
        break;
    }

    if (shareUrl) {
      window.open(shareUrl, "_blank", "noopener,noreferrer");
    }
    this.hideShareModal();
  }

  supportPage() {
    const phoneNumber = "5950976802995";
    const message = encodeURIComponent(
      "¡Hola! Quiero apoyar tu página web de galería de imágenes. Me encanta tu trabajo! 🚀",
    );
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    this.hideShareModal();
  }

  sharePage() {
    if (navigator.share) {
      navigator
        .share({
          title: "Galería Pexels - Descubre imágenes increíbles",
          text: "Mira esta increíble galería de imágenes de Pexels",
          url: window.location.href,
        })
        .catch((error) => {
          console.log("Error al compartir:", error);
        });
    } else {
      this.shareToPlatform("whatsapp");
    }
    this.hideShareModal();
  }

  // Métodos para paleta de colores
  updateColorPalette(photo) {
    // Obtener colores de la foto (Pexels provee avg_color)
    const colors = this.generateColorPalette(photo.avg_color);

    // Actualizar círculos de color
    const colorCircles = document.querySelectorAll(".color-circle");
    colorCircles.forEach((circle, index) => {
      if (colors[index]) {
        circle.style.backgroundColor = colors[index];
        circle.dataset.color = colors[index];
      }
    });

    // Guardar referencia para eventos
    this.colorCircles = Array.from(colorCircles);

    // Agregar event listeners para copiar colores
    this.attachColorCopyEvents();
  }

  generateColorPalette(baseColor) {
    // Si Pexels no provee color, usar grises por defecto
    if (!baseColor) {
      return ["#666666", "#888888", "#AAAAAA", "#CCCCCC", "#EEEEEE"];
    }

    // Convertir HEX a RGB
    const hex = baseColor.replace("#", "");
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Generar variaciones del color base
    return [
      baseColor,
      this.adjustBrightness(r, g, b, 0.7),
      this.adjustBrightness(r, g, b, 1.3),
      this.adjustSaturation(r, g, b, 1.5),
      this.adjustSaturation(r, g, b, 0.5),
    ];
  }

  adjustBrightness(r, g, b, factor) {
    const newR = Math.min(255, Math.max(0, Math.floor(r * factor)));
    const newG = Math.min(255, Math.max(0, Math.floor(g * factor)));
    const newB = Math.min(255, Math.max(0, Math.floor(b * factor)));
    return `#${newR.toString(16).padStart(2, "0")}${newG.toString(16).padStart(2, "0")}${newB.toString(16).padStart(2, "0")}`;
  }

  adjustSaturation(r, g, b, factor) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    let s = delta === 0 ? 0 : delta / max;
    s = Math.min(1, Math.max(0, s * factor));

    const newR = Math.min(
      255,
      Math.max(0, Math.floor(r * (1 + (s - 0.5) * 0.5))),
    );
    const newG = Math.min(
      255,
      Math.max(0, Math.floor(g * (1 + (s - 0.5) * 0.5))),
    );
    const newB = Math.min(
      255,
      Math.max(0, Math.floor(b * (1 + (s - 0.5) * 0.5))),
    );

    return `#${newR.toString(16).padStart(2, "0")}${newG.toString(16).padStart(2, "0")}${newB.toString(16).padStart(2, "0")}`;
  }

  attachColorCopyEvents() {
    this.colorCircles.forEach((circle) => {
      circle.removeEventListener("click", this.handleColorCopy);
      circle.removeEventListener("mouseenter", this.handleColorHover);
      circle.removeEventListener("mouseleave", this.handleColorHoverEnd);

      circle.addEventListener("click", this.handleColorCopy.bind(this));
      circle.addEventListener("mouseenter", this.handleColorHover.bind(this));
      circle.addEventListener(
        "mouseleave",
        this.handleColorHoverEnd.bind(this),
      );
    });
  }

  handleColorCopy(event) {
    const color = event.currentTarget.dataset.color;

    navigator.clipboard
      .writeText(color)
      .then(() => {
        event.currentTarget.classList.add("copied");
        setTimeout(() => {
          event.currentTarget.classList.remove("copied");
        }, 600);

        console.log(`Color copiado: ${color}`);
      })
      .catch((err) => {
        console.error("Error al copiar color:", err);
      });
  }

  handleColorHover(event) {
    const color = event.currentTarget.dataset.color;

    let tooltip = document.querySelector(".color-tooltip");
    if (!tooltip) {
      tooltip = document.createElement("div");
      tooltip.className = "color-tooltip";
      document.body.appendChild(tooltip);
    }

    const rect = event.currentTarget.getBoundingClientRect();
    tooltip.textContent = color;
    tooltip.style.left = `${rect.left + rect.width / 2}px`;
    tooltip.style.top = `${rect.top - 40}px`;
    tooltip.style.transform = "translateX(-50%)";
    tooltip.classList.add("show");
  }

  handleColorHoverEnd() {
    const tooltip = document.querySelector(".color-tooltip");
    if (tooltip) {
      tooltip.classList.remove("show");
    }
  }

  switchTab(tabName) {
    // Actualizar botones
    document.querySelectorAll(".tab-button").forEach((button) => {
      button.classList.toggle("active", button.dataset.tab === tabName);
    });

    this.currentTab = tabName;

    // Inicializar videos solo si es necesario
    if (tabName === "videos" && !this.videosUI) {
      this.initializeVideosUI();
    }

    // Limpiar y cargar contenido del tab activo
    this.reloadCurrentTabContent();
  }

  // Inicializar sistema de videos
  initializeVideosUI() {
    this.videosUI = new VideosUI(this.masonry, this.api);
  }

  // Cargar contenido según tab activo
  async loadContent() {
    if (this.currentTab === "images") {
      await this.loadMoreImages();
    } else if (this.currentTab === "videos" && this.videosUI) {
      await this.videosUI.loadVideos(this.api.currentPage + 1);
    }
  }

  // Limpiar galería según tab activo
  clearGallery() {
    this.masonry.container.innerHTML = "";
    this.masonry.createColumns();

    if (this.currentTab === "videos" && this.videosUI) {
      this.videosUI.clearVideos();
    }
  }
}

// CLASE VIDEOSUI COMPLETA Y MEJORADA CON SELECTOR DE CALIDAD

class VideosUI {
  constructor(masonry, api) {
    this.masonry = masonry;
    this.api = api;
    this.currentVideo = null;
    this.videoPlayer = null;
    this.currentLoadingMessage = null;

    this.currentQualityLoadId = null;

    this.initVideoPlayer();
  }

  initVideoPlayer() {
    // Crear modal personalizado para video con controles modernos
    this.videoModal = document.createElement("div");
    this.videoModal.className = "video-modal";
    this.videoModal.innerHTML = `
            <div class="video-modal-content">
                <!-- Botón cerrar -->
                <button class="video-modal-close">
                    <span class="material-symbols-outlined" translate="no">close</span>
                </button>
                
                <!-- Selector de calidad (ESQUINA SUPERIOR IZQUIERDA) -->
                <div class="quality-selector">
                    <button class="quality-button" title="Calidad del video">
                        <span class="quality-text">Auto</span>
                    </button>
                    <div class="quality-options">
                        <!-- Las opciones se agregarán dinámicamente -->
                    </div>
                </div>
                
                <!-- Indicador de carga -->
                <div class="video-loading-indicator">
                    <div class="loading-spinner"></div>
                </div>
                
                <!-- Reproductor de video -->
                <video class="video-modal-player" playsinline>
                    Tu navegador no soporta el elemento de video.
                </video>
                
                <!-- Controles personalizados MODERNOS -->
                <div class="custom-video-controls">
                    <!-- Primera fila: Controles principales -->
                    <div class="controls-main-row">
                        <!-- Volumen -->
                        <button class="control-button mute-btn" title="Silenciar">
                            <span class="material-symbols-outlined" translate="no">volume_up</span>
                        </button>
                        
                        <!-- Controles centrados: Retroceder - Play/Pausa - Avanzar -->
                        <div class="centered-play-controls">
                            <button class="skip-button backward-btn" title="Retroceder 10s">
                                <span class="material-symbols-outlined" translate="no">fast_rewind</span>
                            </button>
                            
                            <button class="control-button play-pause-btn" title="Reproducir/Pausar">
                                <span class="material-symbols-outlined" translate="no">play_arrow</span>
                            </button>
                            
                            <button class="skip-button forward-btn" title="Avanzar 10s">
                                <span class="material-symbols-outlined" translate="no">fast_forward</span>
                            </button>
                        </div>
                        
                        <!-- Pantalla completa -->
                        <button class="control-button fullscreen-btn" title="Pantalla completa">
                            <span class="material-symbols-outlined" translate="no">fullscreen</span>
                        </button>
                    </div>
                    
                    <!-- Segunda fila: Barra de progreso y velocidad -->
                    <div class="controls-bottom-row">
                        <!-- Tiempo actual -->
                        <div class="time-display current-time">0:00</div>
                        
                        <!-- Barra de progreso -->
                        <div class="main-progress">
                            <div class="progress-hover-time">0:00</div>
                            <div class="progress-container">
                                <div class="progress-fill"></div>
                            </div>
                            <div class="time-display total-time">0:00</div>
                        </div>
                        
                        <!-- Selector de velocidad -->
                        <div class="speed-selector">
                            <button class="speed-button" title="Velocidad de reproducción">
                                <span class="speed-text">1x</span>
                            </button>
                            <div class="speed-options">
                                <button class="speed-option" data-speed="0.5">0.5x</button>
                                <button class="speed-option active" data-speed="1">1x</button>
                                <button class="speed-option" data-speed="1.5">1.5x</button>
                                <button class="speed-option" data-speed="2">2x</button>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Tercera fila: Acciones adicionales -->
                    <div class="controls-actions-row">
                        <button class="action-button download-btn">
                            <span class="material-symbols-outlined" translate="no">download</span>
                            Descargar
                        </button>
                        
                        <button class="action-button share-btn">
                            <span class="material-symbols-outlined" translate="no">share</span>
                            Compartir
                        </button>
                    </div>
                </div>
            </div>
        `;

    document.body.appendChild(this.videoModal);

    // Elementos del reproductor
    this.videoPlayer = this.videoModal.querySelector(".video-modal-player");
    this.playPauseBtn = this.videoModal.querySelector(".play-pause-btn");
    this.progressContainer = this.videoModal.querySelector(
      ".progress-container",
    );
    this.progressFill = this.videoModal.querySelector(".progress-fill");
    this.fullscreenBtn = this.videoModal.querySelector(".fullscreen-btn");
    this.muteBtn = this.videoModal.querySelector(".mute-btn");
    this.closeBtn = this.videoModal.querySelector(".video-modal-close");

    // Nuevos elementos agregados para controles modernos
    this.backwardBtn = this.videoModal.querySelector(".backward-btn");
    this.forwardBtn = this.videoModal.querySelector(".forward-btn");
    this.currentTimeDisplay = this.videoModal.querySelector(".current-time");
    this.totalTimeDisplay = this.videoModal.querySelector(".total-time");
    this.speedButton = this.videoModal.querySelector(".speed-button");
    this.speedOptions = this.videoModal.querySelector(".speed-options");
    this.speedText = this.videoModal.querySelector(".speed-text");
    this.downloadBtn = this.videoModal.querySelector(".download-btn");
    this.shareBtn = this.videoModal.querySelector(".share-btn");
    this.progressHoverTime = this.videoModal.querySelector(
      ".progress-hover-time",
    );
    this.loadingIndicator = this.videoModal.querySelector(
      ".video-loading-indicator",
    );

    // NUEVOS ELEMENTOS PARA SELECTOR DE CALIDAD
    this.qualityButton = this.videoModal.querySelector(".quality-button");
    this.qualityText = this.videoModal.querySelector(".quality-text");
    this.qualityOptions = this.videoModal.querySelector(".quality-options");

    // Configuración inicial del video player
    this.videoPlayer.playsInline = true;
    this.videoPlayer.preload = "metadata";
    this.currentVideoData = null;
    this.playbackRate = 1;
    this.controlsTimeout = null;

    // NUEVAS PROPIEDADES PARA CALIDAD
    this.availableQualities = [];
    this.currentQuality = "auto";
    this.currentQualityFile = null;

    // Inicializar estado
    this.videoPlayer.muted = true;
    this.updateMuteButton();

    // Event listeners
    this.attachVideoPlayerEvents();
  }

  // ===== SELECTOR DE CALIDAD =====

  // Devuelve una etiqueta basada en las dimensiones reales, no en "hd"/"sd".
  getVideoResolutionLabel(file) {
    if (!file) return "Resolución no informada";

    const width = Number(file.width);
    const height = Number(file.height);

    if (Number.isFinite(width) && width > 0 &&
        Number.isFinite(height) && height > 0) {
      const standardHeight = [2160, 1440, 1080, 720, 576, 480]
        .find((value) => Math.abs(height - value) <= 8);
      const qualityLabel = standardHeight ? `${standardHeight}p` : "";
      return qualityLabel || `${width}×${height}`;
    }

    const quality = String(file.quality || "").toLowerCase();
    if (quality === "hd") return "HD";
    if (quality === "sd") return "SD";
    return quality ? this.formatQualityLabel(quality) : "Resolución no informada";
  }

  // Cada archivo se conserva como opción: "hd" puede incluir varias dimensiones.
  extractAvailableQualities(videoFiles) {
    if (!Array.isArray(videoFiles) || videoFiles.length === 0) return [];

    const available = videoFiles
      .map((file, index) => {
        if (!file || !file.link) return null;

        const width = Number(file.width) || 0;
        const height = Number(file.height) || 0;
        const dimensions = width && height ? `${width}×${height}` : "";
        const qualityLabel = this.getVideoResolutionLabel(file);

        return {
          id: `file-${index}-${width}x${height}`,
          label: qualityLabel,
          file,
          resolution: dimensions || String(file.quality || "").toUpperCase(),
          pixels: width * height,
        };
      })
      .filter(Boolean);

    // Ordena por resolución real; los archivos sin dimensiones quedan al final.
    available.sort((a, b) => {
      if (a.pixels && b.pixels) return b.pixels - a.pixels;
      if (a.pixels) return -1;
      if (b.pixels) return 1;
      return 0;
    });

    available.unshift({
      id: "auto",
      label: "Auto",
      file: null,
      resolution: "Mejor opción equilibrada",
      pixels: 0,
    });

    return available;
  }

  // Formatear etiquetas de calidad que no tengan dimensiones conocidas.
  formatQualityLabel(quality) {
    const value = String(quality || "");
    if (value.toLowerCase().includes("k")) return value.toUpperCase();
    if (value.toLowerCase().includes("p")) return value;
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
  }

  // Renderizar opciones de calidad en el dropdown
  renderQualityOptions(qualities) {
    if (!this.qualityOptions) return;

    this.qualityOptions.innerHTML = "";

    qualities.forEach((quality) => {
      const option = document.createElement("button");
      option.className = "quality-option";
      if (quality.id === this.currentQuality) {
        option.classList.add("active");
      }

      option.dataset.quality = quality.id;
      option.dataset.file = JSON.stringify(quality.file);

      option.innerHTML = `
                <span>${quality.label}</span>
                ${quality.resolution ? `<span class="resolution">${quality.resolution}</span>` : ""}
            `;

      option.addEventListener("click", (e) => {
        e.stopPropagation();
        const qualityFile = quality.file ? quality.file : null;
        this.changeQuality(quality.id, qualityFile);
      });

      this.qualityOptions.appendChild(option);
    });
  }

  // Cambiar calidad del video
  changeQuality(qualityId, qualityFile = null) {
    if (!this.currentVideoData || !this.videoPlayer) return;

    // Si ya está en esa calidad, no hacer nada
    if (qualityId === this.currentQuality && qualityId !== "auto") {
      this.hideQualityOptions();
      return;
    }

    // Guardar tiempo actual y estado de reproducción
    const currentTime = this.videoPlayer.currentTime;
    const wasPlaying = !this.videoPlayer.paused;

    console.log(`🔄 Cambiando calidad a: ${qualityId}`);

    let selectedFile = qualityFile;

    // Auto selecciona una resolución equilibrada según las dimensiones reales.
    if (qualityId === "auto") {
      selectedFile = this.getBestVideoQuality(this.currentVideoData.video_files);
      if (selectedFile && selectedFile.link) {
        this.loadVideoWithQuality(selectedFile, currentTime, wasPlaying, qualityId);
      } else {
        return;
      }
    }
    // Si es una calidad específica
    else if (qualityFile && qualityFile.link) {
      this.loadVideoWithQuality(
        qualityFile,
        currentTime,
        wasPlaying,
        qualityId,
      );
    } else {
      console.log("❌ No se encontró archivo para la calidad seleccionada");
      return;
    }

    // Actualizar UI
    this.currentQuality = qualityId;
    this.currentQualityFile = selectedFile;
    this.qualityText.textContent =
      qualityId === "auto" ? "Auto" : this.getVideoResolutionLabel(selectedFile);
    this.qualityButton.classList.toggle("active", qualityId !== "auto");

    // Actualizar opciones activas
    this.qualityOptions
      .querySelectorAll(".quality-option")
      .forEach((option) => {
        option.classList.toggle("active", option.dataset.quality === qualityId);
      });

    this.hideQualityOptions();
    this.showControls();
  }

  // LoadVideoWithQuality
  loadVideoWithQuality(videoFile, currentTime, wasPlaying, qualityId) {
    // NUEVO: Verificar que el modal aún esté abierto
    if (!this.videoModal || !this.videoModal.classList.contains("show")) {
      console.log("⚠️ Modal cerrado, ignorando cambio de calidad");
      return;
    }

    // NUEVO: Verificar que tenemos un archivo válido
    if (!videoFile || !videoFile.link) {
      console.log("❌ Archivo de video no válido");
      this.hideLoadingIndicator();
      return;
    }

    this.showLoadingIndicator();

    // NUEVO: Guardar referencia del intento actual
    const qualityLoadId = Date.now();
    this.currentQualityLoadId = qualityLoadId;

    // Detener eventos anteriores
    this.videoPlayer.oncanplay = null;
    this.videoPlayer.onerror = null;
    this.videoPlayer.onloadeddata = null;

    // Cambiar fuente del video
    this.videoPlayer.src = videoFile.link;
    this.videoPlayer.load();

    // Evento cuando el video está listo
    const onVideoReady = () => {
      // NUEVO: Verificar que todavía sea la misma operación
      if (this.currentQualityLoadId !== qualityLoadId) {
        console.log("⏹️ Operación de calidad cancelada (nueva iniciada)");
        return;
      }

      // NUEVO: Verificar que el modal aún esté abierto
      if (!this.videoModal || !this.videoModal.classList.contains("show")) {
        console.log("⏹️ Modal cerrado durante carga de calidad");
        return;
      }

      this.videoPlayer.currentTime = currentTime;

      if (wasPlaying) {
        this.videoPlayer
          .play()
          .then(() => {
            console.log(`✅ Reproducción reanudada en calidad ${qualityId}`);
            this.hideLoadingIndicator();
          })
          .catch((err) => {
            console.log("❌ Error al reanudar reproducción:", err.message);
            this.hideLoadingIndicator();
          });
      } else {
        this.hideLoadingIndicator();
      }
    };

    // Evento de error
    const onVideoError = (e) => {
      // NUEVO: Verificar que todavía sea la misma operación
      if (this.currentQualityLoadId !== qualityLoadId) return;

      console.log(
        "❌ Error al cargar video con calidad seleccionada:",
        this.videoPlayer.error
          ? this.videoPlayer.error.message
          : "Error desconocido",
      );
      this.hideLoadingIndicator();

      // NUEVO: Solo mostrar notificación si el modal está abierto
      if (this.videoModal && this.videoModal.classList.contains("show")) {
        this.showNotification("No se pudo cargar la calidad seleccionada");
      }

      // Revertir a calidad automática solo si el modal está abierto
      if (this.videoModal && this.videoModal.classList.contains("show")) {
        this.qualityText.textContent = "Auto";
        this.currentQuality = "auto";
      }
    };

    // Configurar eventos
    this.videoPlayer.oncanplay = onVideoReady;
    this.videoPlayer.onerror = onVideoError;

    // También configurar para cuando ya esté cargado
    if (this.videoPlayer.readyState >= 2) {
      onVideoReady();
    }

    // NUEVO: Timeout para prevenir carga infinita
    setTimeout(() => {
      if (
        this.currentQualityLoadId === qualityLoadId &&
        this.videoPlayer.networkState === this.videoPlayer.NETWORK_LOADING
      ) {
        console.log("⏰ Timeout en carga de calidad");
        this.videoPlayer.oncanplay = null;
        this.videoPlayer.onerror = null;
        this.hideLoadingIndicator();
      }
    }, 10000); // 10 segundos timeout
  }

  // Obtener etiqueta para mostrar sin inferir resolución desde la categoría hd/sd.
  getQualityDisplayLabel(qualityId, videoFile = this.currentQualityFile) {
    if (qualityId === "auto") return "Auto";
    return this.getVideoResolutionLabel(videoFile);
  }

  // Mostrar/ocultar opciones de calidad
  toggleQualityOptions() {
    this.qualityOptions.classList.toggle("show");

    // Ocultar otros dropdowns si están abiertos
    if (this.speedOptions && this.speedOptions.classList.contains("show")) {
      this.hideSpeedOptions();
    }

    this.showControls();
  }

  hideQualityOptions() {
    if (this.qualityOptions) {
      this.qualityOptions.classList.remove("show");
    }
  }

  // Función auxiliar para mostrar notificaciones
  showNotification(message) {
    // Crear notificación temporal
    const notification = document.createElement("div");
    notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0, 0, 0, 0.9);
            color: #fff;
            padding: 12px 20px;
            border-radius: 8px;
            z-index: 10004;
            animation: fadeInOut 3s ease;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            font-size: 14px;
        `;
    notification.textContent = message;

    document.body.appendChild(notification);

    // Remover después de 3 segundos
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }

  // ===== FUNCIONES EXISTENTES ACTUALIZADAS =====

  // Crear elemento de video para el masonry
  createVideoElement(videoData) {
    const item = document.createElement("div");
    item.className = "masonry-item video-item";

    // Thumbnail del video
    const thumbnail = document.createElement("div");
    thumbnail.className = "video-thumbnail";

    const img = document.createElement("img");
    img.className = "masonry-image";

    // Thumbnail
    if (videoData.video_pictures && videoData.video_pictures.length > 0) {
      img.src = videoData.video_pictures[0].picture;
    } else {
      img.src = "data:image/svg+xml,...";
    }

    img.alt = videoData.user?.name || "Video de Pexels";
    img.loading = "lazy";

    // ⭐ CLAVE: Reservar el espacio del thumbnail con el aspect ratio del video
    const vw = videoData.width || 16;
    const vh = videoData.height || 9;
    img.width = vw;
    img.height = vh;
    img.style.aspectRatio = `${vw} / ${vh}`;
    img.style.width = "100%";
    img.style.height = "auto";
    img.style.display = "block";

    // Duración del video
    const duration = document.createElement("div");
    duration.className = "video-duration";
    duration.innerHTML = `<span class="material-symbols-outlined" translate="no">slow_motion_video</span> <h4>${this.formatDuration(videoData.duration)}</h4>`;

    // Overlay de play button
    const playOverlay = document.createElement("div");
    playOverlay.className = "video-play-overlay";
    playOverlay.innerHTML = `
            <div class="play-button">
                <span class="material-symbols-outlined" translate="no">play_arrow</span>
            </div>
        `;

    thumbnail.appendChild(img);
    thumbnail.appendChild(duration);
    thumbnail.appendChild(playOverlay);

    // Info del video
    const info = document.createElement("div");
    info.className = "video-info";

    const videographer = document.createElement("div");
    videographer.className = "videographer";
    videographer.textContent = videoData.user?.name || "Pexels";

    // Actions
    const actions = this.createVideoActions(videoData);

    info.appendChild(videographer);
    info.appendChild(actions);

    item.appendChild(thumbnail);
    item.appendChild(info);

    this.attachVideoEvents(item, videoData);

    return item;
  }

  createVideoActions(videoData) {
    const actions = document.createElement("div");
    actions.className = "video-actions";

    const moreBtn = document.createElement("button");
    moreBtn.className = "more-btn";
    moreBtn.innerHTML =
      '<span class="material-symbols-outlined" translate="no">more_horiz</span>';

    const dropdown = document.createElement("div");
    dropdown.className = "dropdown-menu";

    const downloadBtn = document.createElement("button");
    downloadBtn.className = "dropdown-item";
    downloadBtn.innerHTML =
      '<span class="material-symbols-outlined" translate="no">download</span> Descargar';
    downloadBtn.addEventListener("click", () => {
      this.downloadVideo(videoData);
    });

    const shareBtn = document.createElement("button");
    shareBtn.className = "dropdown-item";
    shareBtn.innerHTML =
      '<span class="material-symbols-outlined" translate="no">share</span> Compartir';
    shareBtn.addEventListener("click", () => {
      this.triggerShareModal(videoData);
    });

    dropdown.appendChild(downloadBtn);
    dropdown.appendChild(shareBtn);

    moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdown.classList.toggle("show");
    });

    // Cerrar dropdown al hacer clic fuera
    document.addEventListener("click", () => {
      dropdown.classList.remove("show");
    });

    actions.appendChild(moreBtn);
    actions.appendChild(dropdown);

    return actions;
  }

  attachVideoEvents(videoElement, videoData) {
    const thumbnail = videoElement.querySelector(".video-thumbnail");

    thumbnail.addEventListener("click", () => {
      this.playVideo(videoData);
    });

    // Keyboard support
    videoElement.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this.playVideo(videoData);
      }
    });

    // Hover effects
    videoElement.addEventListener("mouseenter", () => {
      videoElement.classList.add("video-hover");
    });

    videoElement.addEventListener("mouseleave", () => {
      videoElement.classList.remove("video-hover");
    });
  }

  playVideo(videoData) {
    console.log("🎬 Iniciando reproducción de video...");
    this.currentVideoData = videoData; // Guardar referencia para descargar/compartir

    // Extraer calidades disponibles y reiniciar el selector para este video.
    this.availableQualities = this.extractAvailableQualities(
      videoData.video_files,
    );
    this.currentQuality = "auto";
    this.currentQualityFile = null;

    // Cancelar cualquier operación de calidad anterior.
    this.currentQualityLoadId = null;

    // Renderizar opciones con "Auto" ya seleccionado.
    this.renderQualityOptions(this.availableQualities);

    // Pausar cualquier reproducción previa
    this.videoPlayer.pause();
    this.videoPlayer.currentTime = 0;

    // Configurar para mejor compatibilidad
    this.videoPlayer.playsInline = true;
    this.videoPlayer.muted = true;
    this.videoPlayer.preload = "auto";
    this.updateMuteButton();

    // Encontrar el archivo de video con calidad balanceada (Auto por defecto)
    const videoFile = this.getBestVideoQuality(videoData.video_files);

    if (videoFile && videoFile.link) {
      console.log(`📹 URL del video: ${videoFile.link}`);
      console.log(`🎚️ Calidad: ${videoFile.quality}`);

      // NUEVO: Guardar archivo de calidad actual
      this.currentQualityFile = videoFile;
      this.currentQuality = "auto";
      this.qualityText.textContent = "Auto";
      this.qualityButton.classList.remove("active");

      this.videoPlayer.src = videoFile.link;
      this.videoModal.classList.add("show");
      this.showControls();

      // Mostrar indicador de carga
      this.showLoadingIndicator();

      // Intentar reproducir cuando el video esté listo
      const playVideoWhenReady = () => {
        if (this.videoPlayer.readyState >= 2) {
          // HAVE_CURRENT_DATA o más
          this.videoPlayer
            .play()
            .then(() => {
              console.log("✅ Reproducción iniciada exitosamente");
              this.hideLoadingIndicator();
            })
            .catch((err) => {
              console.log("❌ Error en play():", err.name);

              // Estrategia 2: Esperar un poco y reintentar
              setTimeout(() => {
                console.log("🔄 Reintentando reproducción...");
                this.videoPlayer.play().catch((err2) => {
                  console.log("❌ Segundo intento fallido:", err2.name);
                });
              }, 500);
            });
        } else {
          // Si no está listo, esperar un poco más
          setTimeout(playVideoWhenReady, 100);
        }
      };

      // Configurar eventos de carga
      this.videoPlayer.oncanplaythrough = () => {
        console.log("📦 Video listo para reproducir");
        playVideoWhenReady();
      };

      this.videoPlayer.onloadeddata = () => {
        console.log("📊 Datos del video cargados");
      };

      // También intentar después de un timeout
      setTimeout(() => {
        if (this.videoPlayer.paused) {
          console.log("⏰ Timeout - forzando reproducción");
          playVideoWhenReady();
        }
      }, 2000);

      // Manejar errores de carga
      this.videoPlayer.onerror = (e) => {
        console.log("🚨 Error de carga del video:", this.videoPlayer.error);
        this.hideLoadingIndicator();
      };
    } else {
      console.log("❌ No se encontró archivo de video adecuado");
    }
  }

  getBestVideoQuality(videoFiles) {
    if (!Array.isArray(videoFiles) || videoFiles.length === 0) return null;

    const validFiles = videoFiles.filter((file) => file && file.link);
    if (validFiles.length === 0) return null;

    const withDimensions = validFiles.filter(
      (file) => Number(file.width) > 0 && Number(file.height) > 0,
    );

    if (withDimensions.length > 0) {
      const maxBalancedPixels = 1920 * 1080;
      const balancedFiles = withDimensions.filter(
        (file) => Number(file.width) * Number(file.height) <= maxBalancedPixels,
      );

      // Prioriza la mayor resolución hasta Full HD; si no existe, la menor disponible.
      const candidates = balancedFiles.length > 0 ? balancedFiles : withDimensions;
      return [...candidates].sort((a, b) => {
        const pixelsA = Number(a.width) * Number(a.height);
        const pixelsB = Number(b.width) * Number(b.height);
        return balancedFiles.length > 0 ? pixelsB - pixelsA : pixelsA - pixelsB;
      })[0];
    }

    // Compatibilidad con respuestas que no incluyan dimensiones.
    const preferredQualities = ["hd", "sd"];
    for (const quality of preferredQualities) {
      const match = validFiles.find(
        (file) => String(file.quality || "").toLowerCase() === quality,
      );
      if (match) return match;
    }

    return validFiles[0];
  }

  downloadVideo(videoData) {
    const videoFile = this.getBestVideoQuality(videoData.video_files);

    if (videoFile && videoFile.link) {
      const a = document.createElement("a");
      a.href = videoFile.link;
      a.download = `pexels_video_${videoData.id}.mp4`;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }

  shareVideo(videoData) {
    if (navigator.share) {
      navigator
        .share({
          title: `Video de ${videoData.user?.name || "Pexels"}`,
          text: videoData.url,
          url: videoData.url,
        })
        .catch((error) => {
          console.log("Error al compartir video:", error);
        });
    } else {
      // Fallback - copiar URL al portapapeles
      navigator.clipboard.writeText(videoData.url).then(() => {
        alert("URL del video copiada al portapapeles");
      });
    }
  }

  formatDuration(seconds) {
    if (!seconds) return "0:00";

    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  stopCurrentVideo() {
    if (this.videoPlayer) {
      this.videoPlayer.pause();
      this.videoPlayer.src = "";
      this.videoPlayer.style.display = "none";
    }
  }

  // Cargar videos en el masonry
  async loadVideos(page = 1) {
    if (!this.api || this.isLoadingVideos || this.api.isLoading || !this.api.hasMore) return false;
    this.isLoadingVideos = true;

    try {
      const data = await this.api.fetchVideos(page, 10);
      if (!data || !Array.isArray(data.videos) || data.videos.length === 0) {
        return false;
      }

      const videos = data.videos;
      const skeletonStart = performance.now();
      const skeletons = this.masonry.addSkeletonItems(videos.map((video) => ({
        kind: "video",
        aspectRatio: Number(video.width) > 0 && Number(video.height) > 0
          ? video.width / video.height
          : 16 / 9,
      })));

      // VideosUI debe precargar sus propias miniaturas; el helper de GalleryUI
      // no pertenece a esta clase y provocaba el TypeError al cambiar de tab.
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
      this.hideLoadingMessage();
    }
  }

  preloadVideoThumbnail(url) {
    if (!url) return Promise.resolve(false);
    return new Promise((resolve) => {
      const image = new Image();
      const finish = (loaded) => resolve(loaded);
      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      image.src = url;
      if (image.complete) finish(image.naturalWidth > 0);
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

  // Método para mostrar mensaje de carga
  showLoadingMessage() {
    // Crear elemento de mensaje de carga
    const loadingMessage = document.createElement("div");
    loadingMessage.className = "video-loading-message";
    loadingMessage.innerHTML = `
            <div class="loading-content">
                <span class="material-symbols-outlined" translate="no">download</span>
                <p>Loading videos. This may take a moment depending on your internet connection...</p>
            </div>
        `;

    // Guardar referencia para poder eliminarlo después
    this.currentLoadingMessage = loadingMessage;

    // Agregar al masonry
    this.masonry.addItems([loadingMessage]);
  }

  // Método para ocultar mensaje de carga
  hideLoadingMessage() {
    if (this.currentLoadingMessage) {
      this.currentLoadingMessage.remove();
      this.currentLoadingMessage = null;
    }
  }

  // Limpiar galería de videos
  clearVideos() {
    this.hideVideoPlayer();
    this.videoPlayer.src = "";
    // También ocultar mensaje de carga si está visible
    this.hideLoadingMessage();
  }

  // ===== EVENTOS DEL REPRODUCTOR MEJORADO =====

  attachVideoPlayerEvents() {
    // Play/Pause
    this.playPauseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.togglePlayPause();
    });

    // Retroceder 10 segundos
    this.backwardBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.skipBackward();
    });

    // Avanzar 10 segundos
    this.forwardBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.skipForward();
    });

    // Progress bar - click para buscar
    this.progressContainer.addEventListener("click", (e) => {
      e.stopPropagation();
      this.seekVideo(e);
    });

    // Progress bar - hover para previsualizar tiempo
    this.progressContainer.addEventListener("mousemove", (e) => {
      this.updateHoverTime(e);
    });

    this.progressContainer.addEventListener("mouseleave", () => {
      this.progressHoverTime.style.display = "none";
    });

    // Fullscreen
    this.fullscreenBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleFullscreen();
    });

    // Mute
    this.muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleMute();
    });

    // Cerrar modal
    this.closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.hideVideoPlayer();
    });

    // NUEVO: Selector de calidad
    this.qualityButton.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleQualityOptions();
    });

    // Selector de velocidad
    this.speedButton.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleSpeedOptions();
    });

    // Opciones de velocidad
    this.speedOptions.querySelectorAll(".speed-option").forEach((option) => {
      option.addEventListener("click", (e) => {
        e.stopPropagation();
        this.changePlaybackRate(parseFloat(e.target.dataset.speed));
      });
    });

    // Botón de descarga
    this.downloadBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this.currentVideoData) {
        this.downloadVideo(this.currentVideoData);
      }
    });

    // Botón de compartir
    this.shareBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this.currentVideoData) {
        this.triggerShareModal(this.currentVideoData);
      }
    });

    // MOSTRAR/OCULTAR CONTROLES AL HACER CLICK EN EL MODAL (Característica 6)
    this.videoModal.addEventListener("click", (e) => {
      // Si se hace click en el video o en el contenido del modal (no en los controles)
      if (e.target === this.videoModal || e.target === this.videoPlayer) {
        this.toggleControls();
      }
    });

    // Cerrar modal al hacer click fuera del contenido
    this.videoModal.addEventListener("click", (e) => {
      if (e.target === this.videoModal) {
        this.hideVideoPlayer();
      }
    });

    // NUEVO: Cerrar opciones de calidad al hacer click fuera
    document.addEventListener("click", (e) => {
      if (
        this.qualityButton &&
        this.qualityOptions &&
        !this.qualityButton.contains(e.target) &&
        !this.qualityOptions.contains(e.target)
      ) {
        this.hideQualityOptions();
      }

      if (
        this.speedOptions &&
        this.speedButton &&
        !this.speedButton.contains(e.target) &&
        !this.speedOptions.contains(e.target)
      ) {
        this.hideSpeedOptions();
      }
    });

    // Eventos del video
    this.videoPlayer.addEventListener("timeupdate", () => {
      this.updateProgress();
      this.updateCurrentTime();
    });

    this.videoPlayer.addEventListener("play", () => {
      this.updatePlayPauseButton(true);
    });

    this.videoPlayer.addEventListener("pause", () => {
      this.updatePlayPauseButton(false);
    });

    this.videoPlayer.addEventListener("ended", () => {
      this.updatePlayPauseButton(false);
      // Cuando termina, mostrar controles
      this.showControls();
    });

    this.videoPlayer.addEventListener("loadedmetadata", () => {
      this.updateTotalTime();
    });

    this.videoPlayer.addEventListener("waiting", () => {
      this.showLoadingIndicator();
    });

    this.videoPlayer.addEventListener("playing", () => {
      this.hideLoadingIndicator();
    });

    this.videoPlayer.addEventListener("seeking", () => {
      this.showLoadingIndicator();
    });

    this.videoPlayer.addEventListener("seeked", () => {
      this.hideLoadingIndicator();
    });

    this.videoPlayer.addEventListener("error", (e) => {
      console.log("🚨 Error del video:", this.videoPlayer.error);
      this.hideLoadingIndicator();
    });

    // Tecla ESC para cerrar
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.videoModal.classList.contains("show")) {
        if (this.speedOptions.classList.contains("show")) {
          this.hideSpeedOptions();
        } else if (this.qualityOptions.classList.contains("show")) {
          this.hideQualityOptions();
        } else {
          this.hideVideoPlayer();
        }
      }

      // Espacio para play/pause
      if (e.key === " " && this.videoModal.classList.contains("show")) {
        e.preventDefault();
        this.togglePlayPause();
      }

      // Flechas para avanzar/retroceder
      if (e.key === "ArrowLeft" && this.videoModal.classList.contains("show")) {
        e.preventDefault();
        this.skipBackward();
      }

      if (
        e.key === "ArrowRight" &&
        this.videoModal.classList.contains("show")
      ) {
        e.preventDefault();
        this.skipForward();
      }
    });

    // Actualizar controles cuando cambia el tamaño de la ventana
    window.addEventListener("resize", () => {
      this.resetControlsTimeout();
    });
  }

  // ===== FUNCIONES EXISTENTES =====

  // 1. Mostrar/Ocultar controles
  toggleControls() {
    this.videoModal.classList.toggle("controls-hidden");

    // Si los controles están visibles, ocultarlos después de 3 segundos de inactividad
    if (!this.videoModal.classList.contains("controls-hidden")) {
      this.resetControlsTimeout();
    }
  }

  showControls() {
    this.videoModal.classList.remove("controls-hidden");
    this.resetControlsTimeout();
  }

  hideControls() {
    this.videoModal.classList.add("controls-hidden");
  }

  resetControlsTimeout() {
    // Limpiar timeout anterior
    if (this.controlsTimeout) {
      clearTimeout(this.controlsTimeout);
    }

    // Ocultar controles después de 3 segundos de inactividad
    this.controlsTimeout = setTimeout(() => {
      if (!this.videoPlayer.paused) {
        this.hideControls();
      }
    }, 3000);
  }

  // 2. Retroceder 10 segundos
  skipBackward() {
    if (this.videoPlayer.duration) {
      this.videoPlayer.currentTime = Math.max(
        0,
        this.videoPlayer.currentTime - 10,
      );
      this.showControls();
    }
  }

  // 3. Avanzar 10 segundos
  skipForward() {
    if (this.videoPlayer.duration) {
      this.videoPlayer.currentTime = Math.min(
        this.videoPlayer.duration,
        this.videoPlayer.currentTime + 10,
      );
      this.showControls();
    }
  }

  // 4. Cambiar velocidad de reproducción (Característica 3)
  changePlaybackRate(speed) {
    this.playbackRate = speed;
    this.videoPlayer.playbackRate = speed;
    this.speedText.textContent = `${speed}x`;

    // Actualizar opciones activas
    this.speedOptions.querySelectorAll(".speed-option").forEach((option) => {
      option.classList.toggle(
        "active",
        parseFloat(option.dataset.speed) === speed,
      );
    });

    // Actualizar botón principal
    this.speedButton.classList.toggle("active", speed !== 1);

    this.hideSpeedOptions();
    this.showControls();
  }

  toggleSpeedOptions() {
    this.speedOptions.classList.toggle("show");
    this.showControls();
  }

  hideSpeedOptions() {
    if (this.speedOptions) {
      this.speedOptions.classList.remove("show");
    }
  }

  // 5. Actualizar tiempo actual y total
  updateCurrentTime() {
    if (this.currentTimeDisplay) {
      this.currentTimeDisplay.textContent = this.formatTime(
        this.videoPlayer.currentTime,
      );
    }
  }

  updateTotalTime() {
    if (this.totalTimeDisplay && this.videoPlayer.duration) {
      this.totalTimeDisplay.textContent = this.formatTime(
        this.videoPlayer.duration,
      );
    }
  }

  formatTime(seconds) {
    if (isNaN(seconds)) return "0:00";

    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    } else {
      return `${mins}:${secs.toString().padStart(2, "0")}`;
    }
  }

  // 6. Previsualizar tiempo al pasar el mouse sobre la barra
  updateHoverTime(e) {
    if (!this.videoPlayer.duration) return;

    const rect = this.progressContainer.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const hoverTime = percent * this.videoPlayer.duration;

    if (!isNaN(hoverTime) && this.progressHoverTime) {
      this.progressHoverTime.textContent = this.formatTime(hoverTime);
      this.progressHoverTime.style.left = `${percent * 100}%`;
      this.progressHoverTime.style.display = "block";
    }
  }

  // 7. Indicador de carga
  showLoadingIndicator() {
    if (this.loadingIndicator) {
      this.loadingIndicator.classList.add("active");
    }
  }

  hideLoadingIndicator() {
    if (this.loadingIndicator) {
      this.loadingIndicator.classList.remove("active");
    }
  }

  // ACTUALIZAR LA FUNCIÓN hideVideoPlayer
  hideVideoPlayer() {
    // NUEVO: Limpiar todos los event listeners primero
    this.cleanupVideoEvents();

    // NUEVO: Resetear el video completamente
    if (this.videoPlayer) {
      this.videoPlayer.pause();
      this.videoPlayer.currentTime = 0;
      this.videoPlayer.src = "";
      this.videoPlayer.load(); // Forzar reset
    }

    // Ocultar selector de calidad
    this.hideQualityOptions();

    // Reiniciar calidad
    this.currentQuality = "auto";
    this.currentQualityFile = null;
    if (this.qualityText) {
      this.qualityText.textContent = "Auto";
    }
    if (this.qualityButton) {
      this.qualityButton.classList.remove("active");
    }

    // NUEVO: Limpiar datos del video actual
    this.currentVideoData = null;

    if (this.videoModal) {
      this.videoModal.classList.remove("show");
      this.videoModal.classList.remove("controls-hidden");
    }

    // Limpiar timeout de controles
    if (this.controlsTimeout) {
      clearTimeout(this.controlsTimeout);
      this.controlsTimeout = null;
    }

    // Ocultar opciones de velocidad
    this.hideSpeedOptions();

    // Ocultar indicador de carga
    this.hideLoadingIndicator();
  }

  // Funcion de cleanupVideoEvents
  cleanupVideoEvents() {
    if (!this.videoPlayer) return;

    // Guardar estado actual
    const currentSrc = this.videoPlayer.src;
    const currentTime = this.videoPlayer.currentTime;
    const isPaused = this.videoPlayer.paused;
    const isMuted = this.videoPlayer.muted;
    const playbackRate = this.videoPlayer.playbackRate;

    // Crear nuevo elemento de video
    const newVideo = document.createElement("video");
    newVideo.className = "video-modal-player";
    newVideo.playsInline = true;

    // Copiar atributos importantes
    if (currentSrc) {
      newVideo.src = currentSrc;
      newVideo.currentTime = currentTime;
    }
    newVideo.muted = isMuted;
    newVideo.playbackRate = playbackRate;

    // Reemplazar el video
    this.videoPlayer.parentNode.replaceChild(newVideo, this.videoPlayer);

    // Actualizar referencia
    this.videoPlayer = newVideo;

    // Restaurar estado de reproducción
    if (!isPaused && currentSrc) {
      this.videoPlayer.play().catch((e) => {
        console.log(
          "⚠️ No se pudo reanudar después de limpiar eventos:",
          e.message,
        );
      });
    }

    // Reconectar event listeners básicos
    this.reconnectVideoEvents();

    console.log("🧹 Event listeners del video limpiados y reconectados");
  }

  // NUEVA FUNCIÓN: Reconectar event listeners básicos
  reconnectVideoEvents() {
    if (!this.videoPlayer) return;

    // Solo reconectar eventos esenciales
    this.videoPlayer.addEventListener("timeupdate", () => {
      this.updateProgress();
      this.updateCurrentTime();
    });

    this.videoPlayer.addEventListener("play", () => {
      this.updatePlayPauseButton(true);
    });

    this.videoPlayer.addEventListener("pause", () => {
      this.updatePlayPauseButton(false);
    });

    this.videoPlayer.addEventListener("ended", () => {
      this.updatePlayPauseButton(false);
      this.showControls();
    });

    this.videoPlayer.addEventListener("loadedmetadata", () => {
      this.updateTotalTime();
    });

    this.videoPlayer.addEventListener("error", (e) => {
      // NUEVO: Solo loguear si el modal está abierto
      if (this.videoModal && this.videoModal.classList.contains("show")) {
        console.log(
          "🚨 Error del video:",
          this.videoPlayer.error
            ? this.videoPlayer.error.message
            : "Error desconocido",
        );
        this.hideLoadingIndicator();
      }
    });
  }

  // 9. Función de compatibilidad para métodos existentes
  updatePlayPauseButton(isPlaying) {
    if (this.playPauseBtn) {
      const icon = this.playPauseBtn.querySelector(
        ".material-symbols-outlined",
      );
      icon.textContent = isPlaying ? "pause" : "play_arrow";
    }
  }

  // 10. Función de mute actualizada
  updateMuteButton() {
    if (this.muteBtn) {
      const icon = this.muteBtn.querySelector(".material-symbols-outlined");
      icon.textContent = this.videoPlayer.muted ? "no_sound" : "volume_up";
      this.muteBtn.classList.toggle("active", this.videoPlayer.muted);
    }
  }

  toggleMute() {
    this.videoPlayer.muted = !this.videoPlayer.muted;
    this.updateMuteButton();
    this.showControls();
  }

  togglePlayPause() {
    if (this.videoPlayer.paused || this.videoPlayer.ended) {
      this.videoPlayer.play();
    } else {
      this.videoPlayer.pause();
    }
    this.showControls();
  }

  // 11. Función seekVideo actualizada
  seekVideo(e) {
    if (!this.videoPlayer.duration) return;

    const rect = this.progressContainer.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    this.videoPlayer.currentTime = percent * this.videoPlayer.duration;
    this.showControls();
  }

  // 12. Función updateProgress actualizada
  updateProgress() {
    if (this.videoPlayer.duration && this.progressFill) {
      const percent =
        (this.videoPlayer.currentTime / this.videoPlayer.duration) * 100;
      this.progressFill.style.width = percent + "%";
    }
  }

  // 13. Función toggleFullscreen actualizada
  toggleFullscreen() {
    if (!document.fullscreenElement) {
      this.videoModal.requestFullscreen().catch((err) => {
        console.log("Error al entrar en fullscreen:", err);
      });
    } else {
      document.exitFullscreen();
    }
    this.showControls();
  }

  // 14. Método para compartir videos
  triggerShareModal(videoData) {
    // Disparamos un evento personalizado que GalleryUI puede escuchar
    const shareEvent = new CustomEvent("videoShareRequest", {
      detail: {
        url: videoData.url,
        title: `Video de ${videoData.user?.name || "Pexels"}`,
        type: "video",
      },
    });

    window.dispatchEvent(shareEvent);
  }
}
