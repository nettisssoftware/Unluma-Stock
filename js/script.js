// Inicialización de la aplicación
document.addEventListener('DOMContentLoaded', () => {
    const apiKey = 'Xg9GyCn2b6NViQp4vdVsvk9ct8l34qmGcoBECc7b2MuQiv7T3B56wLHL';
    const container = document.getElementById('masonryContainer');
    
    // Crear instancias
    const masonry = new MasonryLayout(container, { gap: 10 });
    const api = new PexelsAPI(apiKey);
    const ui = new GalleryUI(masonry, api);
    
    // NUEVO: Cargar CSS de videos
    const videosCSS = document.createElement('link');
    videosCSS.rel = 'stylesheet';
    videosCSS.href = 'css/videos-ui.css';
    document.head.appendChild(videosCSS);
    
    // Event listener para guardar historial
    window.addEventListener('searchPerformed', (e) => {
        ui.saveToSearchHistory(e.detail);
    });
    
    // Renderizar historial al cargar
    setTimeout(() => {
        ui.renderSearchHistory();
    }, 100);
    
    // Cargar imágenes iniciales
    ui.loadMoreImages();
    
    // Exponer objetos globalmente para depuración
    window.masonry = masonry;
    window.api = api;
    window.ui = ui;
});