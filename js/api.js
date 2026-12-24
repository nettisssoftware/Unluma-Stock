class PexelsAPI {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.baseURL = 'https://api.pexels.com/v1';
        this.videosBaseURL = `${this.baseURL}/videos`;
        this.currentPage = 1;
        this.isLoading = false;
        this.hasMore = true;
        this.rateLimit = null;
    }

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
            headers: { Authorization: this.apiKey }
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
        const url = this.buildUrl(this.baseURL, 'curated', params);
        return this.fetchCollection(url, pagination.page, 'photos', 'images');
    }

    async fetchVideos(page = 1, perPage = 20, popularFilters = {}) {
        const pagination = this.normalizePagination(page, perPage);
        const params = {
            page: pagination.page,
            per_page: pagination.perPage
        };
        const allowedPopularFilters = ['min_width', 'min_height', 'min_duration', 'max_duration'];
        allowedPopularFilters.forEach((key) => {
            const value = popularFilters[key];
            if (Number.isFinite(Number(value)) && Number(value) > 0) {
                params[key] = Math.floor(Number(value));
            }
        });
        const url = this.buildUrl(this.videosBaseURL, 'popular', params);
        return this.fetchCollection(url, pagination.page, 'videos', 'videos');
    }

    async fetchImageById(id) {
        if (!id) throw new Error('Falta el ID de la imagen.');
        return this.requestJson(this.buildUrl(this.baseURL, 'photos/' + encodeURIComponent(id)));
    }
    async fetchVideoById(id) {
        if (!id) throw new Error('Falta el ID del video.');
        return this.requestJson(this.buildUrl(this.videosBaseURL, 'videos/' + encodeURIComponent(id)));
    }
    async searchRelatedImages(query, perPage = 16) {
        if (!query) return { photos: [] };
        return this.requestJson(this.buildUrl(this.baseURL, 'search', { query, page: 1, per_page: Math.min(80, perPage) }));
    }
    async searchRelatedVideos(query, perPage = 16) {
        if (!query) return { videos: [] };
        return this.requestJson(this.buildUrl(this.videosBaseURL, 'search', { query, page: 1, per_page: Math.min(80, perPage) }));
    }
}


// API compartida entre el feed y la página de detalles.
window.PexelsAPI = PexelsAPI;
