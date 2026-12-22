class PexelsAPI {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.baseURL = 'https://api.pexels.com/v1';
        this.videosBaseURL = `${this.baseURL}/videos`;
        this.currentPage = 1;
        this.currentQuery = '';
        this.currentOrientation = '';
        this.currentColor = '';
        this.currentSize = '';
        this.isLoading = false;
        this.hasMore = true;
        this.rateLimit = null;
    }

    // Normaliza la paginación para respetar los límites documentados por Pexels.
    normalizePagination(page, perPage) {
        const safePage = Number.isFinite(Number(page)) ? Math.floor(Number(page)) : 1;
        const safePerPage = Number.isFinite(Number(perPage)) ? Math.floor(Number(perPage)) : 20;

        return {
            page: Math.max(1, safePage),
            perPage: Math.min(80, Math.max(1, safePerPage))
        };
    }

    buildUrl(base, endpoint, params = {}) {
        const url = new URL(`${base}/${endpoint}`);

        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                url.searchParams.set(key, String(value));
            }
        });

        return url;
    }

    async requestJson(url) {
        const response = await fetch(url, {
            headers: {
                Authorization: this.apiKey
            }
        });

        this.rateLimit = {
            limit: response.headers.get('X-Ratelimit-Limit'),
            remaining: response.headers.get('X-Ratelimit-Remaining'),
            reset: response.headers.get('X-Ratelimit-Reset')
        };

        if (!response.ok) {
            let details = '';

            try {
                const errorData = await response.json();
                details = errorData.error || errorData.message || '';
            } catch (_) {
                // Algunas respuestas de error no incluyen un cuerpo JSON.
            }

            throw new Error(`Pexels API HTTP ${response.status}${details ? `: ${details}` : ''}`);
        }

        return response.json();
    }

    async fetchCollection(url, page, collectionKey, resourceName) {
        if (this.isLoading) return null;

        this.isLoading = true;

        try {
            const data = await this.requestJson(url);

            if (!data || !Array.isArray(data[collectionKey])) {
                throw new Error(`Respuesta inválida de Pexels: falta el array "${collectionKey}"`);
            }

            this.currentPage = Number.isInteger(data.page) ? data.page : page;
            this.hasMore = Boolean(data.next_page);

            return data;
        } catch (error) {
            console.error(`Error fetching ${resourceName} from Pexels:`, error);
            return null;
        } finally {
            this.isLoading = false;
        }
    }

    async fetchImages(page = 1, perPage = 20) {
        const pagination = this.normalizePagination(page, perPage);
        const params = {
            page: pagination.page,
            per_page: pagination.perPage
        };

        let endpoint = 'curated';

        if (this.currentQuery.trim()) {
            endpoint = 'search';
            params.query = this.currentQuery.trim();

            if (['landscape', 'portrait', 'square'].includes(this.currentOrientation)) {
                params.orientation = this.currentOrientation;
            }

            if (this.currentColor) {
                params.color = this.currentColor;
            }

            if (['large', 'medium', 'small'].includes(this.currentSize)) {
                params.size = this.currentSize;
            }
        }

        const url = this.buildUrl(this.baseURL, endpoint, params);
        return this.fetchCollection(url, pagination.page, 'photos', 'images');
    }

    async fetchVideos(page = 1, perPage = 20, popularFilters = {}) {
        const pagination = this.normalizePagination(page, perPage);
        const params = {
            page: pagination.page,
            per_page: pagination.perPage
        };

        let endpoint = 'popular';

        if (this.currentQuery.trim()) {
            endpoint = 'search';
            params.query = this.currentQuery.trim();

            if (['landscape', 'portrait', 'square'].includes(this.currentOrientation)) {
                params.orientation = this.currentOrientation;
            }

            if (['large', 'medium', 'small'].includes(this.currentSize)) {
                params.size = this.currentSize;
            }

            // Pexels no admite "color" ni "min_width" en la búsqueda de vídeos.
            if (popularFilters.locale) {
                params.locale = popularFilters.locale;
            }
        } else {
            // Estos filtros pertenecen exclusivamente al endpoint /videos/popular.
            const allowedPopularFilters = [
                'min_width',
                'min_height',
                'min_duration',
                'max_duration'
            ];

            allowedPopularFilters.forEach((key) => {
                const value = popularFilters[key];
                if (Number.isFinite(Number(value)) && Number(value) > 0) {
                    params[key] = Math.floor(Number(value));
                }
            });
        }

        const url = this.buildUrl(this.videosBaseURL, endpoint, params);
        return this.fetchCollection(url, pagination.page, 'videos', 'videos');
    }

    async fetchVideoById(videoId) {
        const id = Number(videoId);

        if (!Number.isInteger(id) || id <= 0) {
            console.error('Invalid Pexels video ID:', videoId);
            return null;
        }

        try {
            // La ruta documentada incluye /videos/videos/:id.
            const url = this.buildUrl(this.videosBaseURL, `videos/${id}`);
            const data = await this.requestJson(url);

            if (!data || !Array.isArray(data.video_files)) {
                throw new Error('Respuesta inválida de Pexels: faltan los archivos del vídeo');
            }

            return data;
        } catch (error) {
            console.error('Error fetching video by ID:', error);
            return null;
        }
    }

    // Busca vídeos por categoría; Pexels no ofrece un endpoint popular por categoría.
    async fetchPopularVideosByCategory(category, page = 1, perPage = 12) {
        const query = String(category || '').trim();
        if (!query) return null;

        const pagination = this.normalizePagination(page, perPage);
        const params = {
            query,
            page: pagination.page,
            per_page: pagination.perPage
        };

        if (['landscape', 'portrait', 'square'].includes(this.currentOrientation)) {
            params.orientation = this.currentOrientation;
        }

        if (['large', 'medium', 'small'].includes(this.currentSize)) {
            params.size = this.currentSize;
        }

        try {
            const url = this.buildUrl(this.videosBaseURL, 'search', params);
            const data = await this.requestJson(url);

            if (!data || !Array.isArray(data.videos)) {
                throw new Error('Respuesta inválida de Pexels: falta el array "videos"');
            }

            return data;
        } catch (error) {
            console.error('Error fetching videos by category:', error);
            return null;
        }
    }

    setFilters(query = '', orientation = '', color = '', size = '') {
        this.currentQuery = String(query || '').trim();
        this.currentOrientation = orientation;
        this.currentColor = color;
        this.currentSize = size;
        this.currentPage = 0;
        this.hasMore = true;

        if (this.currentQuery) {
            window.dispatchEvent(new CustomEvent('searchPerformed', {
                detail: this.currentQuery
            }));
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

    // Devuelve el archivo reproducible de mayor resolución real, sin mutar videoFiles.
    getBestVideoUrl(videoFiles) {
        if (!Array.isArray(videoFiles) || videoFiles.length === 0) return null;

        const validFiles = videoFiles.filter((file) => file && file.link);
        if (validFiles.length === 0) return null;

        const qualityRank = { hd: 1, sd: 0 };

        const bestFile = [...validFiles].sort((a, b) => {
            const pixelsA = (Number(a.width) || 0) * (Number(a.height) || 0);
            const pixelsB = (Number(b.width) || 0) * (Number(b.height) || 0);

            if (pixelsA !== pixelsB) return pixelsB - pixelsA;

            const rankA = qualityRank[String(a.quality || '').toLowerCase()] ?? -1;
            const rankB = qualityRank[String(b.quality || '').toLowerCase()] ?? -1;
            return rankB - rankA;
        })[0];

        return bestFile.link;
    }

    // Pexels no documenta el ID como indicador de resolución del thumbnail.
    getBestThumbnail(videoPictures) {
        if (!Array.isArray(videoPictures) || videoPictures.length === 0) return null;

        const firstPicture = videoPictures.find((picture) => picture && picture.picture);
        return firstPicture ? firstPicture.picture : null;
    }

    hasVideosSupport() {
        return Boolean(this.videosBaseURL);
    }
}
