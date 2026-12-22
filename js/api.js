class PexelsAPI {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.baseURL = 'https://api.pexels.com/v1';
        this.videosBaseURL = 'https://api.pexels.com/videos';
        this.currentPage = 1;
        this.currentQuery = '';
        this.currentOrientation = '';
        this.currentColor = '';
        this.currentSize = '';
        this.isLoading = false;
        this.hasMore = true;
    }
    
    async fetchImages(page = 1, perPage = 20) {
        if (this.isLoading) return;
        
        this.isLoading = true;
        this.currentPage = page;
        
        try {
            let url;
            
            if (this.currentQuery) {
                url = `${this.baseURL}/search?query=${encodeURIComponent(this.currentQuery)}&page=${page}&per_page=${perPage}`;
                
                // Aplicar filtros si están definidos
                if (this.currentOrientation) {
                    url += `&orientation=${this.currentOrientation}`;
                }
                
                if (this.currentColor) {
                    url += `&color=${this.currentColor.replace('#', '')}`;
                }
                
                if (this.currentSize) {
                    url += `&size=${this.currentSize}`;
                }
            } else {
                url = `${this.baseURL}/curated?page=${page}&per_page=${perPage}`;
            }
            
            const response = await fetch(url, {
                headers: {
                    'Authorization': this.apiKey
                }
            });
            
            if (!response.ok) {
                throw new Error(`Error: ${response.status}`);
            }
            
            const data = await response.json();
            this.hasMore = data.next_page ? true : false;
            this.isLoading = false;
            
            return data;
        } catch (error) {
            console.error('Error fetching images from Pexels:', error);
            this.isLoading = false;
            return null;
        }
    }

    // =============================================
    // NUEVO: MÉTODOS PARA VIDEOS
    // =============================================
    
    async fetchVideos(page = 1, perPage = 20) {
        if (this.isLoading) return;
        
        this.isLoading = true;
        this.currentPage = page;
        
        try {
            let url;
            
            if (this.currentQuery) {
                url = `${this.videosBaseURL}/search?query=${encodeURIComponent(this.currentQuery)}&page=${page}&per_page=${perPage}`;
                
                // Aplicar filtros para videos (si la API los soporta)
                if (this.currentOrientation) {
                    url += `&orientation=${this.currentOrientation}`;
                }
                
                // Los videos pueden tener filtros adicionales
                url += '&min_width=660'; // Calidad mínima
            } else {
                url = `${this.videosBaseURL}/popular?page=${page}&per_page=${perPage}`;
            }
            
            const response = await fetch(url, {
                headers: {
                    'Authorization': this.apiKey
                }
            });
            
            if (!response.ok) {
                throw new Error(`Error: ${response.status}`);
            }
            
            const data = await response.json();
            console.log(data);
            this.hasMore = data.next_page ? true : false;
            this.isLoading = false;
            
            return data;
        } catch (error) {
            console.error('Error fetching videos from Pexels:', error);
            this.isLoading = false;
            return null;
        }
    }
    
    async fetchVideoById(videoId) {
        try {
            const url = `${this.videosBaseURL}/videos/${videoId}`;
            const response = await fetch(url, {
                headers: {
                    'Authorization': this.apiKey
                }
            });
            
            if (!response.ok) {
                throw new Error(`Error: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('Error fetching video by ID:', error);
            return null;
        }
    }
    
    // Método para buscar videos populares por categoría
    async fetchPopularVideosByCategory(category, page = 1, perPage = 12) {
        try {
            const url = `${this.videosBaseURL}/search?query=${encodeURIComponent(category)}&page=${page}&per_page=${perPage}`;
            
            const response = await fetch(url, {
                headers: {
                    'Authorization': this.apiKey
                }
            });
            
            if (!response.ok) {
                throw new Error(`Error: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('Error fetching popular videos by category:', error);
            return null;
        }
    }

    // =============================================
    // MÉTODOS EXISTENTES (sin cambios)
    // =============================================
    
    setFilters(query = '', orientation = '', color = '', size = '') {
        this.currentQuery = query;
        this.currentOrientation = orientation;
        this.currentColor = color;
        this.currentSize = size;
        this.currentPage = 0;
        this.hasMore = true;
        
        // NUEVO: Guardar en historial si hay query
        if (query.trim()) {
            window.dispatchEvent(new CustomEvent('searchPerformed', { detail: query }));
        }
    }
    
    reset() {
        this.currentPage = 0;
        this.currentQuery = '';
        this.currentOrientation = '';
        this.currentColor = '';
        this.currentSize = '';
        this.hasMore = true;
    }

    // =============================================
    // NUEVO: MÉTODOS UTILITARIOS PARA VIDEOS
    // =============================================
    
   // Obtener la URL del video con mejor calidad
    getBestVideoUrl(videoFiles) {
        if (!videoFiles || videoFiles.length === 0) return null;
        // Priorizar: 4K > 1080p > 720p > SD
        const qualityOrder = ['720p', 'hd', 'sd', 'hsl', '4k'];
        const sortedFiles = videoFiles.sort((a, b) => {
            const qualityA = qualityOrder.indexOf(a.quality) || 999;
            const qualityB = qualityOrder.indexOf(b.quality) || 999;
            return qualityA - qualityB;
        });
        
        return sortedFiles[0]?.link || null;
    }
    
    // Obtener thumbnail de mejor calidad
    getBestThumbnail(videoPictures) {
        if (!videoPictures || videoPictures.length === 0) return null;
        
        // Ordenar por ID (asumiendo que IDs más altos son thumbnails más grandes)
        return videoPictures.sort((a, b) => b.id - a.id)[0]?.picture || null;
    }
    
    // Verificar si hay videos disponibles
    hasVideosSupport() {
        return !!this.videosBaseURL;
    }
}